# TAG Briefing Tool - Frontend Only

A beautiful light-themed briefing tool UI built with React, Framer Motion, and Tailwind CSS.

## Features
- ✨ Clean, modern light theme design
- 🎨 Smooth animations with Framer Motion
- 📱 Fully responsive layout
- 🎯 Multi-step briefing workflow
- 💼 Professional Swiss typography (Outfit + Plus Jakarta Sans)

## Quick Start (Frontend Only - No Backend Required)

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Installation & Run

1. Navigate to the frontend folder:
```bash
cd frontend
```

2. Install dependencies:
```bash
yarn install
# or
npm install
```

3. Start the development server:
```bash
yarn start
# or
npm start
```

4. Open your browser to:
```
http://localhost:3000
```

That's it! The UI will work without any backend or database. 🎉

## Project Structure
```
frontend/
├── public/              # Static files
├── src/
│   ├── components/      # Reusable components
│   │   ├── ui/         # Shadcn UI components
│   │   └── Navbar.js   # Navigation bar
│   ├── pages/          # Page components
│   │   ├── CategorySelection.js
│   │   ├── AssetTypeSelection.js
│   │   ├── BriefingForm.js
│   │   ├── ThankYou.js
│   │   └── YourSubmissions.js
│   ├── App.js          # Main app component
│   ├── App.css         # App styles
│   └── index.css       # Global styles
└── package.json        # Dependencies

```

## Pages Flow
1. **Category Selection** → Choose Print/Digital/Video
2. **Asset Type Selection** → Select Magazine Ads, Brochures, etc.
3. **Briefing Form** → Fill in project details
4. **Thank You** → Submission confirmation
5. **Your Submissions** → View all submissions

## Technologies Used
- React 19
- React Router DOM
- Framer Motion (animations)
- Tailwind CSS
- Shadcn/UI Components
- Lucide React (icons)

## Notes
- This is a UI-only demo - no data is saved
- All form submissions are client-side only
- Perfect for prototyping and design showcases
- Backend folder is not needed for this version

## Customization
- Colors: Edit `src/index.css` CSS variables
- Fonts: Modify Google Fonts import in `src/index.css`
- Pages: Update components in `src/pages/`
- Navigation: Modify routes in `src/App.js`

---
Built with ❤️ using React and Tailwind CSS
