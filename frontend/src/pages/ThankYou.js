import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

const ThankYou = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formData, assetName } = location.state || {};

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900">
      <Navbar />
      
      <div className="pt-32 pb-16 px-6">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-lg"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2, type: 'spring' }}
              className="inline-flex items-center justify-center w-24 h-24 bg-blue-50 rounded-full mb-8"
            >
              <CheckCircle2 className="w-12 h-12 text-blue-600" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-5xl font-bold mb-4 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Thank You for Your Submission!
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="text-lg text-gray-600 mb-8"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Your briefing for <span className="text-gray-900 font-bold">'{formData?.assetCode || 'ML-2024-AD-01'}'</span> has been successfully submitted and is being processed.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="flex items-center justify-center gap-4 mb-12"
            >
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </div>
                <span className="text-sm font-bold text-gray-900">DRAFT</span>
              </div>
              
              <div className="h-px w-16 bg-blue-600"></div>
              
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </div>
                <span className="text-sm font-bold text-gray-900">SUBMITTED</span>
              </div>
              
              <div className="h-px w-16 bg-gray-300"></div>
              
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                  <span className="text-gray-500">3</span>
                </div>
                <span className="text-sm text-gray-500">REVIEW</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
            >
              <Button
                onClick={() => navigate('/submissions')}
                data-testid="back-to-dashboard-btn"
                className="bg-blue-600 text-white hover:bg-blue-700 px-8 py-6 text-base font-bold w-full sm:w-auto"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Back to Dashboard
              </Button>
              
              <Button
                onClick={() => navigate('/submissions')}
                data-testid="view-submission-details-btn"
                variant="outline"
                className="bg-white border-gray-300 text-gray-900 hover:bg-gray-50 px-8 py-6 w-full sm:w-auto"
              >
                View Submission Details
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-gray-200"
            >
              <div className="text-left bg-gray-50 border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-blue-50 rounded flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>EMAIL CONFIRMATION</h3>
                </div>
                <p className="text-sm text-gray-600">
                  A detailed receipt and copy of your briefing has been sent to your registered editorial email.
                </p>
              </div>

              <div className="text-left bg-gray-50 border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-blue-50 rounded flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>PROCESSING TIME</h3>
                </div>
                <p className="text-sm text-gray-600">
                  The production team typically reviews new ad briefs within 2-4 business hours during standard operation.
                </p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>

      <footer className="border-t border-gray-200 py-8 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-sm text-gray-500">
            © 2024 TAG. | EDITORIAL SYSTEMS
          </p>
        </div>
      </footer>
    </div>
  );
};

export default ThankYou;