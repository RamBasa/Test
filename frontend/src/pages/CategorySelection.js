import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Book, Monitor, Video, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CategorySelection = () => {
  const navigate = useNavigate();
  const [selectedCategories, setSelectedCategories] = useState([]);

  const categories = [
    {
      id: 'digital',
      name: 'Digital',
      icon: Monitor,
      description: 'Optimized assets for web architectures, cloud platforms, and interactive interfaces.',
      testId: 'category-digital',
    },
    {
      id: 'print',
      name: 'Print',
      icon: Book,
      description: 'High-fidelity publication layouts, stationery systems, and large-format architectural assets.',
      testId: 'category-print',
    },
    {
      id: 'video',
      name: 'Video',
      icon: Video,
      description: 'Dynamic motion systems, broadcast-ready elements, and cinema-grade technical templates.',
      testId: 'category-video',
    },
  ];

  const handleCategoryToggle = (categoryId) => {
    setSelectedCategories(prev => {
      if (prev.includes(categoryId)) {
        return prev.filter(id => id !== categoryId);
      } else {
        return [...prev, categoryId];
      }
    });
  };

  const handleContinue = () => {
    if (selectedCategories.length === 0) return;
    
    // If both Digital and Print are selected, go to combined page
    if (selectedCategories.includes('digital') && selectedCategories.includes('print')) {
      navigate('/combined-asset-selection', { state: { categories: selectedCategories } });
    }
    // If only one category is selected, go to its specific page
    else if (selectedCategories.includes('print')) {
      navigate('/asset-selection', { state: { category: 'print' } });
    } else if (selectedCategories.includes('digital')) {
      navigate('/digital-asset-selection', { state: { category: 'digital' } });
    }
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
            className="text-center mb-16"
          >
            <h1
              className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Choose Your Category
            </h1>
            <p
              className="text-lg text-gray-600 max-w-2xl mx-auto"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Select the primary medium for your next high-performance workflow project.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {categories.map((category, index) => {
              const Icon = category.icon;
              const isSelected = selectedCategories.includes(category.id);
              const isEnabled = category.id === 'digital' || category.id === 'print';
              
              return (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={isEnabled ? {
                    scale: 1.02,
                    boxShadow: '0 0 30px rgba(0, 120, 255, 0.2)',
                  } : {}}
                  data-testid={category.testId}
                  onClick={() => isEnabled && handleCategoryToggle(category.id)}
                  className={`group relative border rounded-lg p-12 min-h-[380px] flex flex-col items-center justify-center text-center shadow-sm transition-all duration-300 ${
                    isEnabled ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                  } ${
                    isSelected 
                      ? 'bg-blue-50 border-blue-600 shadow-xl' 
                      : 'bg-white border-gray-200 hover:border-blue-500 hover:shadow-xl'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-4 right-4 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                      <Check className="w-5 h-5 text-white" />
                    </div>
                  )}
                  
                  {!isEnabled && (
                    <div className="absolute top-4 right-4 px-3 py-1 bg-gray-500 text-white text-xs font-bold rounded-full">
                      COMING SOON
                    </div>
                  )}
                  
                  <div className={`mb-8 p-6 rounded-lg transition-colors ${
                    isSelected ? 'bg-blue-100' : 'bg-gray-50 group-hover:bg-blue-50'
                  }`}>
                    <Icon className={`w-12 h-12 transition-colors ${
                      isSelected ? 'text-blue-600' : 'text-gray-900 group-hover:text-blue-600'
                    }`} />
                  </div>
                  
                  <h2
                    className="text-3xl font-bold mb-4 tracking-tight text-gray-900"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    {category.name}
                  </h2>
                  
                  <p
                    className="text-gray-600 leading-relaxed"
                    style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  >
                    {category.description}
                  </p>

                  {isEnabled && (
                    <div className="mt-8">
                      <span className={`text-sm font-medium ${
                        isSelected ? 'text-blue-600' : 'text-blue-600 group-hover:underline'
                      }`}>
                        {isSelected ? 'Selected ✓' : 'Click to Select'}
                      </span>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {selectedCategories.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-12 flex flex-col items-center gap-4"
            >
              <div className="text-sm text-gray-600">
                {selectedCategories.length} {selectedCategories.length === 1 ? 'category' : 'categories'} selected
              </div>
              <Button
                onClick={handleContinue}
                data-testid="continue-to-assets"
                className="bg-blue-600 text-white hover:bg-blue-700 px-12 py-6 text-lg font-bold"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Continue to Asset Selection →
              </Button>
            </motion.div>
          )}

          <div className="mt-20 flex items-center justify-center gap-12 text-xs text-gray-500 tracking-widest">
            <span>ISO-9001 COMPLIANT</span>
            <span>ENTERPRISE GRADE</span>
            <span>PRECISION BUILT</span>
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

export default CategorySelection;