(async () => {
  const CHECKOUT_URL = "https://buy.polar.sh/polar_cl_dc76cc0a834f4a06a15f145209cec42a";
  
  // State variables
  let userIsPro = false;
  let loggedInUser = null;
  let isScanning = false;
  
  // Cache of results for exports
  let currentUnfollowers = [];
  let currentTrackerList = [];
  
  // DOM Elements
  const tabs = document.querySelectorAll(".nav-item");
  const tabContents = document.querySelectorAll(".tab-content");
  
  const userTierBadge = document.getElementById("user-tier-badge");
  const connectionBanner = document.getElementById("connection-banner");
  const connectionDot = document.getElementById("connection-dot");
  const connectionText = document.getElementById("connection-text");
  const btnLogin = document.getElementById("btn-login");
  const btnScan = document.getElementById("btn-scan");
  
  const progressWrapper = document.getElementById("progress-wrapper");
  const progressLabel = document.getElementById("progress-label");
  const progressPercent = document.getElementById("progress-percent");
  const progressBarFill = document.getElementById("progress-bar-fill");
  
  const valFollowers = document.getElementById("val-followers");
  const valFollowing = document.getElementById("val-following");
  const valUnmutuals = document.getElementById("val-unmutuals");
  const valFans = document.getElementById("val-fans");
  
  const statLastScan = document.getElementById("stat-last-scan");
  const statScansLeft = document.getElementById("stat-scans-left");
  
  const unfollowersCountLbl = document.getElementById("unfollowers-count-lbl");
  const btnCopyUnfollowers = document.getElementById("btn-copy-unfollowers");
  const unfollowersListContainer = document.getElementById("unfollowers-list-container");
  
  const trackerListContainer = document.getElementById("tracker-list-container");
  const btnExportCsv = document.getElementById("btn-export-csv");
  
  const accessModalOverlay = document.getElementById("access-modal-overlay");
  const modalUpgradeBtn = document.getElementById("modal-upgrade-btn");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  
  const btnUpgradePremium = document.getElementById("btn-upgrade-premium");
  const activeLicenseCard = document.getElementById("active-license-card");
  const licenseExpiresVal = document.getElementById("license-expires-val");
  const btnDeactivateLicense = document.getElementById("btn-deactivate-license");
  const licenseEntryCard = document.getElementById("license-entry-card");
  const licenseKeyInput = document.getElementById("license-key-input");
  const btnActivateLicense = document.getElementById("btn-activate-license");
  const licenseErrorText = document.getElementById("license-error-text");
  
  // Sleep Helper to prevent rate limits
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  
  // 1. Tab Navigation
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      if (isScanning) return; // Prevent tab switching during active scan
      
      const targetTab = tab.getAttribute("data-tab");
      tabs.forEach(t => t.classList.remove("active"));
      tabContents.forEach(tc => tc.classList.remove("active"));
      
      tab.classList.add("active");
      document.getElementById(`tab-${targetTab}`).classList.add("active");
    });
  });
  
  // 2. License Management UI Sync
  async function syncLicenseUI() {
    const status = await new Promise(resolve => {
      chrome.runtime.sendMessage({ type: "GET_LICENSE_STATUS" }, resolve);
    });
    
    userIsPro = (status && status.kind === "pro");
    
    if (userIsPro) {
      userTierBadge.textContent = "ELITE PRO";
      userTierBadge.classList.add("pro");
      activeLicenseCard.style.display = "block";
      licenseEntryCard.style.display = "none";
      if (status.expiresAt) {
        licenseExpiresVal.textContent = `Expires: ${new Date(status.expiresAt).toLocaleDateString()}`;
      } else {
        licenseExpiresVal.textContent = "Expires: Lifetime License";
      }
      statScansLeft.textContent = "Unlimited";
    } else {
      userTierBadge.textContent = "BASIC";
      userTierBadge.classList.remove("pro");
      activeLicenseCard.style.display = "none";
      licenseEntryCard.style.display = "block";
      
      const data = await chrome.storage.local.get(["scans_remaining"]);
      const scansLeft = data.scans_remaining !== undefined ? data.scans_remaining : 1;
      statScansLeft.textContent = scansLeft;
    }
  }
  
  // Activate License Key
  btnActivateLicense.addEventListener("click", async () => {
    const key = licenseKeyInput.value.trim();
    licenseErrorText.textContent = "";
    
    if (!key) {
      licenseErrorText.textContent = "Please enter a license key.";
      return;
    }
    
    btnActivateLicense.disabled = true;
    btnActivateLicense.textContent = "Checking...";
    
    chrome.runtime.sendMessage({ type: "ACTIVATE_LICENSE", key }, (res) => {
      btnActivateLicense.disabled = false;
      btnActivateLicense.textContent = "Activate";
      
      if (res && res.success) {
        licenseKeyInput.value = "";
        syncLicenseUI();
      } else {
        if (res && res.error === "limit_reached") {
          licenseErrorText.textContent = "This key has reached its activation limit.";
        } else {
          licenseErrorText.textContent = "Invalid license key. Please check and try again.";
        }
      }
    });
  });
  
  // Deactivate License Key
  btnDeactivateLicense.addEventListener("click", () => {
    if (confirm("Are you sure you want to deactivate your license key on this device?")) {
      chrome.runtime.sendMessage({ type: "DEACTIVATE_LICENSE" }, () => {
        syncLicenseUI();
      });
    }
  });
  
  // Upgrade links
  const handleUpgrade = () => window.open(CHECKOUT_URL, "_blank");
  btnUpgradePremium.addEventListener("click", handleUpgrade);
  modalUpgradeBtn.addEventListener("click", handleUpgrade);
  
  modalCloseBtn.addEventListener("click", () => {
    accessModalOverlay.style.display = "none";
  });
  
  // 3. Instagram Login Check
  async function checkInstagramLogin() {
    connectionBanner.className = "banner alert";
    connectionDot.className = "status-dot offline";
    connectionText.textContent = "Verifying Instagram login status...";
    btnLogin.style.display = "none";
    btnScan.disabled = true;
    
    try {
      // Fetching current user endpoint. X-IG-App-ID is mandatory for Instagram Web endpoints.
      const res = await fetch("https://www.instagram.com/api/v1/web/accounts/current_user/", {
        headers: {
          "X-IG-App-ID": "936619743392459"
        }
      });
      
      if (res.status === 200) {
        const data = await res.json();
        if (data && data.user) {
          loggedInUser = data.user; // Contains username, pk, profile_pic_url, etc.
          connectionBanner.className = "banner success";
          connectionDot.className = "status-dot";
          connectionText.innerHTML = `Connected: <span class="user-name">@${loggedInUser.username}</span>`;
          btnScan.disabled = false;
          return;
        }
      }
      
      // Not logged in or endpoint failed
      connectionText.textContent = "Please log in to Instagram first.";
      btnLogin.style.display = "block";
    } catch (err) {
      connectionText.textContent = "Network error. Make sure you are logged in to Instagram.";
      btnLogin.style.display = "block";
    }
  }
  
  btnLogin.addEventListener("click", () => {
    window.open("https://www.instagram.com/", "_blank");
  });
  
  // 4. Extractor/Scraper Logic
  async function scanFollowersAndFollowing() {
    if (isScanning || !loggedInUser) return;
    
    // Check Free tier scan usage
    if (!userIsPro) {
      const data = await chrome.storage.local.get(["scans_remaining"]);
      const scansLeft = data.scans_remaining !== undefined ? data.scans_remaining : 1;
      if (scansLeft <= 0) {
        accessModalOverlay.style.display = "flex";
        return;
      }
    }
    
    isScanning = true;
    btnScan.disabled = true;
    progressWrapper.style.display = "block";
    progressPercent.textContent = "0%";
    progressBarFill.style.width = "0%";
    
    const userId = loggedInUser.pk;
    const appId = "936619743392459";
    
    let followingList = [];
    let followersList = [];
    
    try {
      // 4A. Fetch Following
      progressLabel.textContent = "Fetching following list...";
      let maxId = "";
      let hasMore = true;
      
      while (hasMore) {
        const url = `https://www.instagram.com/api/v1/friendships/${userId}/following/?count=100&max_id=${maxId}`;
        const res = await fetch(url, { headers: { "X-IG-App-ID": appId } });
        
        if (res.status === 429) {
          throw new Error("rate_limit");
        }
        if (res.status !== 200) {
          throw new Error(`http_${res.status}`);
        }
        
        const data = await res.json();
        if (data && data.users) {
          followingList = followingList.concat(data.users.map(u => ({
            id: u.pk_id || u.pk,
            username: u.username,
            full_name: u.full_name,
            profile_pic_url: u.profile_pic_url
          })));
          
          progressLabel.textContent = `Fetched following: ${followingList.length}...`;
          // Update progress bar to approx 0% - 40% range
          const percent = Math.min(40, Math.round((followingList.length / (followingList.length + 50)) * 40));
          progressPercent.textContent = `${percent}%`;
          progressBarFill.style.width = `${percent}%`;
          
          maxId = data.next_max_id;
          hasMore = !!maxId;
        } else {
          hasMore = false;
        }
        
        if (hasMore) await sleep(1200); // Throttling delay to avoid rate limit
      }
      
      // 4B. Fetch Followers
      progressLabel.textContent = "Fetching followers list...";
      maxId = "";
      hasMore = true;
      
      while (hasMore) {
        const url = `https://www.instagram.com/api/v1/friendships/${userId}/followers/?count=100&max_id=${maxId}`;
        const res = await fetch(url, { headers: { "X-IG-App-ID": appId } });
        
        if (res.status === 429) {
          throw new Error("rate_limit");
        }
        if (res.status !== 200) {
          throw new Error(`http_${res.status}`);
        }
        
        const data = await res.json();
        if (data && data.users) {
          followersList = followersList.concat(data.users.map(u => ({
            id: u.pk_id || u.pk,
            username: u.username,
            full_name: u.full_name,
            profile_pic_url: u.profile_pic_url
          })));
          
          progressLabel.textContent = `Fetched followers: ${followersList.length}...`;
          // Update progress bar to 40% - 90% range
          const percent = 40 + Math.min(50, Math.round((followersList.length / (followersList.length + 50)) * 50));
          progressPercent.textContent = `${percent}%`;
          progressBarFill.style.width = `${percent}%`;
          
          maxId = data.next_max_id;
          hasMore = !!maxId;
        } else {
          hasMore = false;
        }
        
        if (hasMore) await sleep(1200); // Throttling delay to avoid rate limit
      }
      
      progressLabel.textContent = "Analyzing results...";
      progressPercent.textContent = "95%";
      progressBarFill.style.width = "95%";
      await sleep(500);
      
      // 4C. Analytics calculations
      const followingIds = new Set(followingList.map(u => u.id));
      const followersIds = new Set(followersList.map(u => u.id));
      
      // Non-followers (Unmutuals): You follow them, but they don't follow you back
      const unmutuals = followingList.filter(u => !followersIds.has(u.id));
      // Fans: They follow you, but you don't follow them back
      const fans = followersList.filter(u => !followingIds.has(u.id));
      // Mutuals
      const mutuals = followingList.filter(u => followersIds.has(u.id));
      
      // 4D. Lost & New tracker calculations (comparing against prior scan)
      const storage = await chrome.storage.local.get(["previous_followers", "scans_remaining"]);
      const previousFollowers = storage.previous_followers || null;
      
      let newFollowers = [];
      let lostFollowers = [];
      
      if (previousFollowers) {
        const prevFollowersIds = new Set(previousFollowers.map(u => u.id));
        
        // Lost followers: In previous list, but not in current list
        lostFollowers = previousFollowers.filter(u => !followersIds.has(u.id));
        // New followers: In current list, but not in previous list
        newFollowers = followersList.filter(u => !prevFollowersIds.has(u.id));
      }
      
      // 4E. Save states
      const updates = {
        last_scan_timestamp: Date.now(),
        followers_count: followersList.length,
        following_count: followingList.length,
        unmutuals_list: unmutuals,
        fans_count: fans.length,
        previous_followers: followersList // Save current as previous for next run
      };
      
      if (previousFollowers) {
        updates.lost_followers = lostFollowers;
        updates.new_followers = newFollowers;
      }
      
      // If basic user, consume a free scan
      if (!userIsPro) {
        const remaining = Math.max(0, (storage.scans_remaining !== undefined ? storage.scans_remaining : 1) - 1);
        updates.scans_remaining = remaining;
      }
      
      await chrome.storage.local.set(updates);
      
      progressLabel.textContent = "Analysis complete!";
      progressPercent.textContent = "100%";
      progressBarFill.style.width = "100%";
      await sleep(600);
      
      progressWrapper.style.display = "none";
      await renderScanResults();
      await syncLicenseUI();
      
    } catch (err) {
      console.error(err);
      progressLabel.textContent = err.message === "rate_limit" 
        ? "Instagram rate limit hit! Please wait 15 minutes." 
        : "Extraction failed. Try again.";
      progressBarFill.style.background = "#ff0055";
    } finally {
      isScanning = false;
      btnScan.disabled = false;
    }
  }
  
  btnScan.addEventListener("click", scanFollowersAndFollowing);
  
  // 5. Render Scan Data
  async function renderScanResults() {
    const data = await chrome.storage.local.get([
      "last_scan_timestamp",
      "followers_count",
      "following_count",
      "unmutuals_list",
      "fans_count",
      "lost_followers",
      "new_followers"
    ]);
    
    // Update dashboard metrics
    valFollowers.textContent = data.followers_count || 0;
    valFollowing.textContent = data.following_count || 0;
    valUnmutuals.textContent = data.unmutuals_list ? data.unmutuals_list.length : 0;
    valFans.textContent = data.fans_count || 0;
    
    if (data.last_scan_timestamp) {
      statLastScan.textContent = new Date(data.last_scan_timestamp).toLocaleString();
    } else {
      statLastScan.textContent = "Never scanned";
    }
    
    // Render Unfollowers List
    currentUnfollowers = data.unmutuals_list || [];
    unfollowersCountLbl.textContent = `${currentUnfollowers.length} Accounts detected`;
    btnCopyUnfollowers.disabled = currentUnfollowers.length === 0;
    
    if (currentUnfollowers.length > 0) {
      unfollowersListContainer.innerHTML = currentUnfollowers.map(user => `
        <div class="list-item">
          <div class="item-profile">
            <img class="item-avatar" src="${user.profile_pic_url || 'icons/icon128.png'}" onerror="this.src='icons/icon128.png'">
            <div class="item-details">
              <a href="https://www.instagram.com/${user.username}/" target="_blank" class="item-username">@${user.username}</a>
              <span class="item-fullname">${user.full_name || 'Instagram User'}</span>
            </div>
          </div>
          <a href="https://www.instagram.com/${user.username}/" target="_blank" class="btn-visit">
            Profile ↗
          </a>
        </div>
      `).join("");
    } else {
      unfollowersListContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🎉</div>
          <div class="empty-text">Zero unfollowers! Everyone you follow is following you back.</div>
        </div>
      `;
    }
    
    // Render Lost & New Tracker list
    const lost = data.lost_followers || [];
    const gained = data.new_followers || [];
    currentTrackerList = [];
    
    lost.forEach(u => currentTrackerList.push({ ...u, type: "lost" }));
    gained.forEach(u => currentTrackerList.push({ ...u, type: "new" }));
    
    // Sort by type or keep together
    btnExportCsv.disabled = currentTrackerList.length === 0;
    
    if (currentTrackerList.length > 0) {
      trackerListContainer.innerHTML = currentTrackerList.map(user => `
        <div class="list-item">
          <div class="item-profile">
            <img class="item-avatar" src="${user.profile_pic_url || 'icons/icon128.png'}" onerror="this.src='icons/icon128.png'">
            <div class="item-details">
              <a href="https://www.instagram.com/${user.username}/" target="_blank" class="item-username">@${user.username}</a>
              <span class="item-fullname">${user.full_name || 'Instagram User'}</span>
            </div>
          </div>
          <span class="item-badge ${user.type}">
            ${user.type === "lost" ? "Unfollowed" : "New Follower"}
          </span>
        </div>
      `).join("");
    } else {
      trackerListContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🛰️</div>
          <div class="empty-text">No follower shifts detected. Run another scan later to identify new/lost followers.</div>
        </div>
      `;
    }
  }
  
  // 6. Action: Copy Unfollowers
  btnCopyUnfollowers.addEventListener("click", () => {
    if (currentUnfollowers.length === 0) return;
    const usernames = currentUnfollowers.map(u => `@${u.username}`).join(", ");
    navigator.clipboard.writeText(usernames).then(() => {
      btnCopyUnfollowers.textContent = "Copied!";
      setTimeout(() => {
        btnCopyUnfollowers.textContent = "Copy Usernames";
      }, 1500);
    });
  });
  
  // 7. Action: Export Tracker CSV
  btnExportCsv.addEventListener("click", () => {
    if (currentTrackerList.length === 0) return;
    
    // Construct CSV content
    let csvContent = "data:text/csv;charset=utf-8,Username,Full Name,Event Type\n";
    currentTrackerList.forEach(user => {
      const name = (user.full_name || "Instagram User").replace(/"/g, '""');
      const event = user.type === "lost" ? "UNFOLLOWED" : "NEW_FOLLOWER";
      csvContent += `"${user.username}","${name}","${event}"\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const dateStr = new Date().toISOString().slice(0, 10);
    
    chrome.downloads.create({
      url: encodedUri,
      filename: `igunfollowai_tracker_${dateStr}.csv`,
      saveAs: true
    });
  });
  
  // Init
  await syncLicenseUI();
  await checkInstagramLogin();
  await renderScanResults();
  
})();
