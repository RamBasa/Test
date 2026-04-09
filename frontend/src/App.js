import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import CategorySelection from '@/pages/CategorySelection';
import AssetTypeSelection from '@/pages/AssetTypeSelection';
import BriefingForm from '@/pages/BriefingForm';
import ThankYou from '@/pages/ThankYou';
import YourSubmissions from '@/pages/YourSubmissions';

function App() {
  return (
    <div className="App dark">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<CategorySelection />} />
          <Route path="/asset-selection" element={<AssetTypeSelection />} />
          <Route path="/briefing-form" element={<BriefingForm />} />
          <Route path="/thank-you" element={<ThankYou />} />
          <Route path="/submissions" element={<YourSubmissions />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;