import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import CategorySelection from '@/pages/CategorySelection';
import AssetTypeSelection from '@/pages/AssetTypeSelection';
import DigitalAssetTypeSelection from '@/pages/DigitalAssetTypeSelection';
import CombinedAssetTypeSelection from '@/pages/CombinedAssetTypeSelection';
import MultiFormFlow from '@/pages/MultiFormFlow';
import BriefingForm from '@/pages/BriefingForm';
import DigitalBriefingForm_Banner from '@/pages/DigitalBriefingForm_Banner';
import DigitalBriefingForm_Emailer from '@/pages/DigitalBriefingForm_Emailer';
import DigitalBriefingForm_LandingPage from '@/pages/DigitalBriefingForm_LandingPage';
import DigitalBriefingForm_Website from '@/pages/DigitalBriefingForm_Website';
import DigitalBriefingForm_ELearning from '@/pages/DigitalBriefingForm_ELearning';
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
          <Route path="/combined-asset-selection" element={<CombinedAssetTypeSelection />} />
          <Route path="/multi-form-flow" element={<MultiFormFlow />} />
          <Route path="/briefing-form" element={<BriefingForm />} />
          <Route path="/digital-briefing-banner" element={<DigitalBriefingForm_Banner />} />
          <Route path="/digital-briefing-emailer" element={<DigitalBriefingForm_Emailer />} />
          <Route path="/digital-briefing-landing-page" element={<DigitalBriefingForm_LandingPage />} />
          <Route path="/digital-briefing-website" element={<DigitalBriefingForm_Website />} />
          <Route path="/digital-briefing-elearning" element={<DigitalBriefingForm_ELearning />} />
          <Route path="/thank-you" element={<ThankYou />} />
          <Route path="/submissions" element={<YourSubmissions />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;