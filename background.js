const POLAR_ORGANIZATION_ID = "30810015-cdd4-4f01-ab8e-854614049e08";
const POLAR_API_URL = "https://api.polar.sh/v1/customer-portal/license-keys";
const REVALIDATE_ALARM = "revalidate-license";

// Check if license is valid
async function getLicenseStatus() {
  const data = await chrome.storage.local.get(["pro_license", "pro_status_cache", "pro_last_validated_at"]);
  if (!data.pro_license) {
    return { kind: "free", error: null };
  }
  
  // Cache check (valid for 24 hours)
  const now = Date.now();
  const cacheAge = now - (data.pro_last_validated_at || 0);
  if (cacheAge < 24 * 60 * 60 * 1000 && data.pro_status_cache) {
    return data.pro_status_cache;
  }
  
  // Revalidate with API
  try {
    const status = await validateLicenseAPI(data.pro_license);
    return status;
  } catch (err) {
    // If network error, fallback to cached status if available
    if (data.pro_status_cache) {
      return data.pro_status_cache;
    }
    return { kind: "free", error: "network_error" };
  }
}

// Polar API Helper for Activation
async function activateLicenseAPI(key) {
  const deviceFp = await getDeviceFingerprint();
  const url = `${POLAR_API_URL}/activate`;
  
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      key: key,
      organization_id: POLAR_ORGANIZATION_ID,
      label: deviceFp
    })
  });
  
  const data = await res.json();
  
  if (res.status === 200 || res.status === 201) {
    const status = {
      kind: "pro",
      expiresAt: data.license_key?.expires_at ? Date.parse(data.license_key.expires_at) : null,
      activationId: data.id
    };
    
    await chrome.storage.local.set({
      pro_license: key,
      pro_activation_id: data.id,
      pro_status_cache: status,
      pro_last_validated_at: Date.now()
    });
    
    return { success: true, status };
  }
  
  let errorReason = "invalid_key";
  if (res.status === 403 && data.detail === "ActivationsLimitReached") {
    errorReason = "limit_reached";
  }
  
  return { success: false, error: errorReason };
}

// Polar API Helper for Validation
async function validateLicenseAPI(key) {
  const data = await chrome.storage.local.get(["pro_activation_id"]);
  if (!data.pro_activation_id) {
    throw new Error("No activation ID found");
  }
  
  const url = `${POLAR_API_URL}/validate`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      key: key,
      organization_id: POLAR_ORGANIZATION_ID,
      activation_id: data.pro_activation_id
    })
  });
  
  const responseData = await res.json();
  
  if (res.status === 200) {
    if (responseData.status === "granted") {
      const status = {
        kind: "pro",
        expiresAt: responseData.license_key?.expires_at ? Date.parse(responseData.license_key.expires_at) : null,
        activationId: data.pro_activation_id
      };
      
      await chrome.storage.local.set({
        pro_status_cache: status,
        pro_last_validated_at: Date.now()
      });
      
      return status;
    }
  }
  
  // Clean up license if invalid
  await chrome.storage.local.remove(["pro_license", "pro_activation_id", "pro_status_cache", "pro_last_validated_at"]);
  return { kind: "free", error: "invalid_key" };
}

// Unique device fingerprint helper
async function getDeviceFingerprint() {
  const systemInfo = [
    navigator.userAgent || "UserAgent",
    navigator.platform || "Platform",
    navigator.language || "Language"
  ].join("|");
  
  const encoder = new TextEncoder();
  const data = encoder.encode(systemInfo);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

// Event Listeners
chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create(REVALIDATE_ALARM, { periodInMinutes: 30 });
  
  // Initialize free tier limit details if not present
  const data = await chrome.storage.local.get(["scans_remaining"]);
  if (data.scans_remaining === undefined) {
    await chrome.storage.local.set({ scans_remaining: 1 }); // 1 free scan
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === REVALIDATE_ALARM) {
    const data = await chrome.storage.local.get(["pro_license"]);
    if (data.pro_license) {
      try {
        await validateLicenseAPI(data.pro_license);
      } catch (e) {
        console.error("Auto-revalidation failed", e);
      }
    }
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "ACTIVATE_LICENSE") {
    activateLicenseAPI(msg.key)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
  
  if (msg.type === "DEACTIVATE_LICENSE") {
    chrome.storage.local.remove(["pro_license", "pro_activation_id", "pro_status_cache", "pro_last_validated_at"])
      .then(() => sendResponse({ success: true }))
      .catch(err => sendResponse({ success: false }));
    return true;
  }
  
  if (msg.type === "GET_LICENSE_STATUS") {
    getLicenseStatus()
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ kind: "free", error: err.message }));
    return true;
  }
});
