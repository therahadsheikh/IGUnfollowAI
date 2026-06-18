# IGUnfollowAI — Instagram Followers Tracker

IGUnfollowAI is a premium, high-performance Chrome Extension that tracks Instagram unfollowers, new followers, fans, and mutual connections. Designed with a futuristic cyber-glass aesthetic (dark mode with neon-cyan and magenta glows), it runs locally inside the browser using secure endpoints and stores data in standard Chrome Local Storage.

---

## 🚀 Key Features

1. **Dashboard Overview**: Get high-level analytics of your Instagram account at a glance (Total Followers, Following, Not Following Back, Fans).
2. **Unfollowers Detector**: Instantly list accounts that you follow but who don't follow you back, with direct links to navigate and manage them on Instagram.
3. **Lost & New (Radar)**: Compare your current scanner results with previous scans to see exactly who followed or unfollowed you between scans.
4. **Excel/CSV Export**: Export your historical lost and new followers data directly into spreadsheet format.
5. **Polar.sh Integration**: Equip the extension with a robust premium-lock verification system using Polar.sh license keys.

---

## 📂 Project Structure

* **[manifest.json](file:///C:/Users/omite/ideas/GoogleExtension/IGUnfollowAI_InstagramFollowersAndUnfollowersTracker/manifest.json)**: Entry point defining metadata, action popups, background worker, storage permissions, and host permissions for `instagram.com` and `polar.sh`.
* **[background.js](file:///C:/Users/omite/ideas/GoogleExtension/IGUnfollowAI_InstagramFollowersAndUnfollowersTracker/background.js)**: Manages key check alerts every 30 minutes, licensing activation and validation against Polar.sh API endpoints, and holds session state.
* **[popup.html](file:///C:/Users/omite/ideas/GoogleExtension/IGUnfollowAI_InstagramFollowersAndUnfollowersTracker/popup.html)**: Main user interface designed with a glowing glassmorphism aesthetic, tab controllers, metric cards, scanner progress indicators, list views, and license entry forms.
* **[popup.js](file:///C:/Users/omite/ideas/GoogleExtension/IGUnfollowAI_InstagramFollowersAndUnfollowersTracker/popup.js)**: Orchestrates the Instagram API pagination scraper, rate limit mitigation delays, follower comparison math, CSV downloads, clipboard operations, and licensing actions.
* **[icons/](file:///C:/Users/omite/ideas/GoogleExtension/IGUnfollowAI_InstagramFollowersAndUnfollowersTracker/icons/)**: Clean SVG-rendered PNG icons scaling across 16px, 48px, and 128px assets.

---

## 🎨 Futuristic Aesthetics

* **Fonts**: `Inter` loaded from Google Fonts.
* **Base Background**: Deep radial gradient representing space elements (`#030307` and `#0d0c1d`).
* **Accents**: Neon Cyan (`#00f2ff`) representing analytical accuracy, and Neon Magenta (`#ff007f`) representing critical warnings.
* **Glassmorphism**: Glass cards layered with transparent borders (`rgba(255, 255, 255, 0.06)`) and reflective glow-on-hover effects.

---

## ⚙️ How to Load and Test

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** in the top-left corner.
5. Select the folder: `C:\Users\omite\ideas\GoogleExtension\IGUnfollowAI_InstagramFollowersAndUnfollowersTracker`.
6. Open your extension bar, pin **IGUnfollowAI**, and start tracking your followers.

*Note: Ensure you are logged into Instagram on Chrome (`https://instagram.com/`) before clicking the "Analyze Followers" button.*
