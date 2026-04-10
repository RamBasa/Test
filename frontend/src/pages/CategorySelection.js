import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Book, Monitor, Video } from 'lucide-react';

const CategorySelection = () => {
  const navigate = useNavigate();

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

  const handleCategoryClick = (categoryId) => {
    if (categoryId === 'print') {
      navigate('/asset-selection', { state: { category: categoryId } });
    } else if (categoryId === 'digital') {
      navigate('/digital-asset-selection', { state: { category: categoryId } });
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
              return (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={{
                    scale: 1.02,
                    boxShadow: '0 0 30px rgba(0, 120, 255, 0.2)',
                  }}
                  data-testid={category.testId}
                  onClick={() => handleCategoryClick(category.id)}
                  className="group relative bg-white border border-gray-200 rounded-lg p-12 cursor-pointer hover:border-blue-500 transition-all duration-300 min-h-[380px] flex flex-col items-center justify-center text-center shadow-sm hover:shadow-xl"
                >
                  <div className="mb-8 p-6 bg-gray-50 rounded-lg group-hover:bg-blue-50 transition-colors">
                    <Icon className="w-12 h-12 text-gray-900 group-hover:text-blue-600 transition-colors" />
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

                  <div className="mt-8">
                    <span className="text-blue-600 text-sm font-medium group-hover:underline">
                      Select Stream →
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>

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