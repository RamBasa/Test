import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const MultiFormFlow = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedAssets = [], currentIndex = 0 } = location.state || {};

  useEffect(() => {
    if (selectedAssets.length === 0) {
      // No assets selected, redirect to home
      navigate('/');
      return;
    }

    const currentAsset = selectedAssets[currentIndex];
    if (!currentAsset) {
      // All forms completed, go to thank you page
      navigate('/thank-you', { state: { multiForm: true, totalForms: selectedAssets.length } });
      return;
    }

    // Route to the appropriate form based on asset type
    const routeMap = {
      // Print assets
      'magazine-ads': '/briefing-form',
      'brochures': '/briefing-form',
      'posters': '/briefing-form',
      'booklets': '/briefing-form',
      'pos-material': '/briefing-form',
      'ooh-billboards': '/briefing-form',
      'influencer-content': '/briefing-form',
      // Digital assets
      'banner': '/digital-briefing-banner',
      'emailer': '/digital-briefing-emailer',
      'landing-page': '/digital-briefing-landing-page',
      'website': '/digital-briefing-website',
      'e-learning': '/digital-briefing-elearning',
    };

    const route = routeMap[currentAsset.id];
    if (route) {
      navigate(route, {
        state: {
          asset: currentAsset.name,
          category: currentAsset.category, // Add category info
          multiFormFlow: true,
          selectedAssets,
          currentIndex,
          totalForms: selectedAssets.length,
        },
      });
    }
  }, [selectedAssets, currentIndex, navigate]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-gray-600">Loading form...</p>
      </div>
    </div>
  );
};

export default MultiFormFlow;
