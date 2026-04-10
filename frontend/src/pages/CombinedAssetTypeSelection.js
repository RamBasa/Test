import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Book, FileText, Image, MapPin, Users, Megaphone, Monitor, Mail, Layout, Globe, GraduationCap, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

const CombinedAssetTypeSelection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedAssets, setSelectedAssets] = useState([]);

  const printAssets = [
    {
      id: 'magazine-ads',
      name: 'Magazine Ads',
      category: 'print',
      icon: Book,
      description: 'High-fidelity editorial placements designed for premium gloss publications.',
      tags: ['FULL PAGE', 'DOUBLE SPREAD', 'BLEED OPTIMIZED'],
    },
    {
      id: 'brochures',
      name: 'Brochures',
      category: 'print',
      icon: FileText,
      description: 'Multi-fold technical specifications and brand stories.',
    },
    {
      id: 'posters',
      name: 'Posters',
      category: 'print',
      icon: Image,
      description: 'Large format impact visuals for environmental branding.',
    },
    {
      id: 'booklets',
      name: 'Booklets',
      category: 'print',
      icon: Book,
      description: 'Comprehensive multi-page documentation and catalogs.',
    },
    {
      id: 'pos-material',
      name: 'POS material',
      category: 'print',
      icon: MapPin,
      description: 'Point-of-sale collateral and retail shelf-talkers.',
    },
    {
      id: 'ooh-billboards',
      name: 'OOH Billboards',
      category: 'print',
      icon: Megaphone,
      description: 'Out-of-home massive scale visibility placements.',
    },
    {
      id: 'influencer-content',
      name: 'Influencer content',
      category: 'print',
      icon: Users,
      description: 'Physical unboxing kits and exclusive PR mailer cards.',
    },
  ];

  const digitalAssets = [
    {
      id: 'banner',
      name: 'Banner',
      category: 'digital',
      icon: Monitor,
      description: 'Display banners, social static, animated HTML5, and GIF advertisements.',
      tags: ['DISPLAY', 'SOCIAL', 'ANIMATED'],
    },
    {
      id: 'emailer',
      name: 'Emailer',
      category: 'digital',
      icon: Mail,
      description: 'Email marketing templates and responsive HTML email designs.',
    },
    {
      id: 'landing-page',
      name: 'Landing Page',
      category: 'digital',
      icon: Layout,
      description: 'High-converting landing pages for campaigns and promotions.',
    },
    {
      id: 'website',
      name: 'Website',
      category: 'digital',
      icon: Globe,
      description: 'Full website design and development projects.',
    },
    {
      id: 'e-learning',
      name: 'E-Learning',
      category: 'digital',
      icon: GraduationCap,
      description: 'Interactive e-learning modules and educational content.',
    },
  ];

  const allAssets = [...printAssets, ...digitalAssets];

  const handleAssetToggle = (assetId) => {
    setSelectedAssets(prev => {
      if (prev.includes(assetId)) {
        return prev.filter(id => id !== assetId);
      } else {
        return [...prev, assetId];
      }
    });
  };

  const handleContinue = () => {
    if (selectedAssets.length === 0) return;
    
    // Navigate to form flow with selected assets (without icon components)
    const selectedAssetData = allAssets
      .filter(asset => selectedAssets.includes(asset.id))
      .map(asset => ({
        id: asset.id,
        name: asset.name,
        category: asset.category,
        description: asset.description,
      }));
    
    navigate('/multi-form-flow', { state: { selectedAssets: selectedAssetData, currentIndex: 0 } });
  };

  const getCategoryBadgeColor = (category) => {
    return category === 'print' ? 'bg-purple-50 text-purple-600 border-purple-200' : 'bg-blue-50 text-blue-600 border-blue-200';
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
            <Button
              variant="ghost"
              onClick={() => navigate('/')}
              data-testid="back-to-categories"
              className="mb-4 text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Categories
            </Button>

            <div className="flex items-center justify-center gap-3 mb-6">
              <div className="inline-flex items-center px-4 py-2 bg-purple-50 rounded-full text-sm font-medium text-purple-600">
                PRINT MEDIA
              </div>
              <span className="text-gray-400">+</span>
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 rounded-full text-sm font-medium text-blue-600">
                DIGITAL MEDIA
              </div>
            </div>
            
            <h1
              className="text-5xl sm:text-6xl font-bold mb-6 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Select Asset Types
            </h1>
            <p
              className="text-lg text-gray-600 max-w-2xl mx-auto"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Choose one or more deliverables for your campaign. You'll fill out forms for each selected type.
            </p>
          </motion.div>

          {/* Print Assets Section */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold mb-6 text-purple-700" style={{ fontFamily: 'Outfit, sans-serif' }}>
              PRINT ASSETS
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {printAssets.map((asset, index) => {
                const Icon = asset.icon;
                const isSelected = selectedAssets.includes(asset.id);
                
                return (
                  <motion.div
                    key={asset.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                    className="relative"
                  >
                    <label
                      htmlFor={`asset-${asset.id}`}
                      className={`block bg-white border-2 rounded-lg p-6 cursor-pointer transition-all duration-300 shadow-sm h-full ${
                        isSelected
                          ? 'border-purple-600 shadow-lg shadow-purple-100'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-start gap-3 mb-4">
                        <Checkbox
                          id={`asset-${asset.id}`}
                          checked={isSelected}
                          onCheckedChange={() => handleAssetToggle(asset.id)}
                          data-testid={`asset-${asset.id}`}
                          className="mt-1"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-purple-50 rounded-lg inline-block">
                              <Icon className="w-6 h-6 text-purple-600" />
                            </div>
                            <h3
                              className="text-lg font-bold tracking-tight text-gray-900"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              {asset.name}
                            </h3>
                          </div>
                          
                          <p
                            className="text-sm text-gray-600 mb-3"
                            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                          >
                            {asset.description}
                          </p>

                          {asset.tags && (
                            <div className="flex flex-wrap gap-2">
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
                        </div>
                      </div>
                    </label>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Digital Assets Section */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold mb-6 text-blue-700" style={{ fontFamily: 'Outfit, sans-serif' }}>
              DIGITAL ASSETS
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {digitalAssets.map((asset, index) => {
                const Icon = asset.icon;
                const isSelected = selectedAssets.includes(asset.id);
                
                return (
                  <motion.div
                    key={asset.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: (printAssets.length + index) * 0.05 }}
                    className="relative"
                  >
                    <label
                      htmlFor={`asset-${asset.id}`}
                      className={`block bg-white border-2 rounded-lg p-6 cursor-pointer transition-all duration-300 shadow-sm h-full ${
                        isSelected
                          ? 'border-blue-600 shadow-lg shadow-blue-100'
                          : 'border-gray-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-start gap-3 mb-4">
                        <Checkbox
                          id={`asset-${asset.id}`}
                          checked={isSelected}
                          onCheckedChange={() => handleAssetToggle(asset.id)}
                          data-testid={`asset-${asset.id}`}
                          className="mt-1"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-blue-50 rounded-lg inline-block">
                              <Icon className="w-6 h-6 text-blue-600" />
                            </div>
                            <h3
                              className="text-lg font-bold tracking-tight text-gray-900"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              {asset.name}
                            </h3>
                          </div>
                          
                          <p
                            className="text-sm text-gray-600 mb-3"
                            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                          >
                            {asset.description}
                          </p>

                          {asset.tags && (
                            <div className="flex flex-wrap gap-2">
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
                        </div>
                      </div>
                    </label>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {selectedAssets.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center gap-4 pt-8 border-t border-gray-200"
            >
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-2">
                  {selectedAssets.length} {selectedAssets.length === 1 ? 'asset type' : 'asset types'} selected
                </p>
                <p className="text-xs text-gray-500">
                  You'll fill out {selectedAssets.length} briefing {selectedAssets.length === 1 ? 'form' : 'forms'}
                </p>
              </div>
              <Button
                onClick={handleContinue}
                data-testid="continue-to-forms"
                className="bg-blue-600 text-white hover:bg-blue-700 px-12 py-6 text-lg font-bold"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Start Filling Forms ({selectedAssets.length}) →
              </Button>
            </motion.div>
          )}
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

export default CombinedAssetTypeSelection;
