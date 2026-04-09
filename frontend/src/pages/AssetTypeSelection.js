import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Book, FileText, Image, MapPin, Users, Megaphone, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

const AssetTypeSelection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedAsset, setSelectedAsset] = useState('magazine-ads');

  const assetTypes = [
    {
      id: 'magazine-ads',
      name: 'Magazine Ads',
      icon: Book,
      description: 'High-fidelity editorial placements designed for premium gloss publications and technical journals.',
      tags: ['FULL PAGE', 'DOUBLE SPREAD', 'BLEED OPTIMIZED'],
    },
    {
      id: 'brochures',
      name: 'Brochures',
      icon: FileText,
      description: 'Multi-fold technical specifications and brand stories.',
    },
    {
      id: 'posters',
      name: 'Posters',
      icon: Image,
      description: 'Large format impact visuals for environmental branding.',
    },
    {
      id: 'booklets',
      name: 'Booklets',
      icon: Book,
      description: 'Comprehensive multi-page documentation and catalogs.',
    },
    {
      id: 'pos-material',
      name: 'POS material',
      icon: MapPin,
      description: 'Point-of-sale collateral and retail shelf-talkers.',
    },
    {
      id: 'ooh-billboards',
      name: 'OOH Billboards',
      icon: Megaphone,
      description: 'Out-of-home massive scale visibility placements.',
    },
    {
      id: 'influencer-content',
      name: 'Influencer content',
      icon: Users,
      description: 'Physical unboxing kits and exclusive PR mailer cards.',
    },
  ];

  const handleContinue = () => {
    const asset = assetTypes.find(a => a.id === selectedAsset);
    navigate('/briefing-form', { state: { asset: asset?.name } });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900">
      <Navbar />
      
      <div className="pt-32 pb-16 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 rounded-full mb-6 text-sm font-medium text-blue-600">
              <Book className="w-4 h-4 mr-2" />
              PRINT MEDIA
            </div>
            
            <h1
              className="text-5xl sm:text-6xl font-bold mb-6 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Select Asset Type
            </h1>
            <p
              className="text-lg text-gray-600 max-w-2xl mx-auto"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Choose the specific deliverable for your print campaign architecture.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            {assetTypes.map((asset, index) => {
              const Icon = asset.icon;
              const isSelected = selectedAsset === asset.id;
              const isHighlighted = asset.id === 'magazine-ads';
              
              return (
                <motion.div
                  key={asset.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  onClick={() => setSelectedAsset(asset.id)}
                  data-testid={`asset-${asset.id}`}
                  className={`relative bg-white border-2 rounded-lg p-6 cursor-pointer transition-all duration-300 shadow-sm ${
                    isSelected
                      ? 'border-blue-600 shadow-lg shadow-blue-100'
                      : 'border-gray-200 hover:border-blue-300'
                  } ${isHighlighted ? 'ring-2 ring-blue-200' : ''}`}
                >
                  {isSelected && (
                    <div className="absolute top-4 right-4 px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-full">
                      ACTIVE SELECTION
                    </div>
                  )}
                  
                  <div className="mb-4 p-3 bg-blue-50 rounded-lg inline-block">
                    <Icon className="w-8 h-8 text-blue-600" />
                  </div>
                  
                  <h3
                    className="text-xl font-bold mb-2 tracking-tight text-gray-900"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    {asset.name}
                  </h3>
                  
                  <p
                    className="text-sm text-gray-600 mb-3"
                    style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  >
                    {asset.description}
                  </p>

                  {asset.tags && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      {asset.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-8 border-t border-gray-200">
            <Button
              variant="ghost"
              onClick={() => navigate('/')}
              data-testid="back-to-categories"
              className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Categories
            </Button>

            <Button
              onClick={handleContinue}
              data-testid="continue-btn"
              className="bg-blue-600 text-white hover:bg-blue-700 px-8 py-6 text-base font-bold"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Continue with {assetTypes.find(a => a.id === selectedAsset)?.name} →
            </Button>
          </div>
        </div>
      </div>

      <footer className="border-t border-gray-200 py-8 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-8 text-sm text-gray-500">
          <a href="#" className="hover:text-gray-900 transition-colors">PRIVACY POLICY</a>
          <a href="#" className="hover:text-gray-900 transition-colors">TERMS OF SERVICE</a>
          <a href="#" className="hover:text-gray-900 transition-colors">SUPPORT</a>
        </div>
      </footer>
    </div>
  );
};

export default AssetTypeSelection;