# 📖 The Goodman Family Cookbook

A family recipe web application built specifically for Mom & Dad Goodman to easily preserve, organize, and share beloved family dishes, photos, and web recipes with no logins, passwords, or complicated setups required.

---

## ✨ Features

- **No Passwords or Logins**: Immediate open access designed for easy cooking and browsing on iPads, laptops, or mobile phones.
- **📸 Photos & Recipe Cards**: Attach a meal photo and a separate readable recipe-card photo to the same recipe. Switching modes preserves written ingredients and directions.
- **Review before saving**: Preview recipe details, then confirm the save. Unfinished forms are saved locally on the current device when browser storage is available; photo-only entries can be completed later.
- **🔗 Website Bookmarks**: Save a recipe website with its title and preview image when available. The full recipe stays on the original website unless you add written details.
- **💛 Family Memories & Stories**: Every recipe features dedicated space for notes like *"Grandma's recipe from 1978"* or holiday traditions.
- **Meal Reviews**: Optionally rate ease, price, and time, and leave a note. Favorite recipes with the heart button.
- **🥕 Interactive Kitchen Checklists**: Cross off ingredients as you measure them, and check off instruction steps as you cook.
- **🎨 Warm Matte Aesthetic**: Designed according to the design system in `~/wiki`—using warm terracotta, soft creams, sage green, and typography crafted for effortless reading.
- **🔥 Firebase Firestore Realtime Sync**: Any changes made by family members instantly reflect on everyone's screens with automatic listener teardown to prevent leaks.
- **🖨️ Print & Share Ready**: One-click print styling and share links.

---

## 🛠️ Technology Stack

- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS** (Custom warm matte palette: Terracotta, Cream, Sage, Sunflower, Berry)
- **Lucide Icons**
- **Firebase 11** (Modular Firestore SDK)

---

## 🚀 Running Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run regression tests (also run before GitHub Pages deployment)
npm test

# Build for production
npm run build
```

---

## 🔒 Firebase Security Rules

Firestore rules are configured for open family access (`allow read, write: if true;`) on the `recipes` collection and deployed directly to `sandbox-ed1e2`.
