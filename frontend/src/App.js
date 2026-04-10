import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import CategorySelection from '@/pages/CategorySelection';
import AssetTypeSelection from '@/pages/AssetTypeSelection';
import DigitalAssetTypeSelection from '@/pages/DigitalAssetTypeSelection';
import BriefingForm from '@/pages/BriefingForm';
import DigitalBriefingForm_Banner from '@/pages/DigitalBriefingForm_Banner';
import ThankYou from '@/pages/ThankYou';
import YourSubmissions from '@/pages/YourSubmissions';

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<CategorySelection />} />
          <Route path="/asset-selection" element={<AssetTypeSelection />} />
          <Route path="/digital-asset-selection" element={<DigitalAssetTypeSelection />} />
          <Route path="/briefing-form" element={<BriefingForm />} />
          <Route path="/digital-briefing-banner" element={<DigitalBriefingForm_Banner />} />
          <Route path="/thank-you" element={<ThankYou />} />
          <Route path="/submissions" element={<YourSubmissions />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;