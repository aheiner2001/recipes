# 📖 The Goodman Family Cookbook

A family recipe web application built specifically for Mom & Dad Goodman to easily preserve, organize, and share beloved family dishes, photos, and web recipes with no logins, passwords, or complicated setups required.

---

## ✨ Features

- **No Passwords or Logins**: Immediate open access designed for easy cooking and browsing on iPads, laptops, or mobile phones.
- **📸 Add Photos & Recipe Cards**: Take a photo directly with a phone camera, upload a scanned index card, or paste an image URL. Built-in canvas compression keeps uploads ultra-fast and lightweight.
- **🔗 Import from Website Links**: Paste any online recipe link (AllRecipes, NYT Cooking, food blogs) to automatically extract title, preview images, and ingredients via Schema.org/Recipe!
- **💛 Family Memories & Stories**: Every recipe features dedicated space for notes like *"Grandma's recipe from 1978"* or holiday traditions.
- **✓ Made This**: Mark a recipe as made once per browser, with a separate Undo action. Existing historical counts are preserved; without login, separate browsers/devices cannot be reliably matched to the same person.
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
