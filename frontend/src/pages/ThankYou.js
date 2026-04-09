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
    <div className="min-h-screen bg-[#050505] text-white">
      <Navbar />
      
      <div className="pt-32 pb-16 px-6">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="bg-[#121212] border border-[#262626] rounded-2xl p-12 text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2, type: 'spring' }}
              className="inline-flex items-center justify-center w-24 h-24 bg-[#00F0FF]/10 rounded-full mb-8"
            >
              <CheckCircle2 className="w-12 h-12 text-[#00F0FF]" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-5xl font-bold mb-4 tracking-tight"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Thank You for Your Submission!
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="text-lg text-[#A1A1AA] mb-8"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Your briefing for <span className="text-white font-bold">'{formData?.assetCode || 'ML-2024-AD-01'}'</span> has been successfully submitted and is being processed.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="flex items-center justify-center gap-4 mb-12"
            >
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-[#00F0FF] flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-[#050505]" />
                </div>
                <span className="text-sm font-bold">DRAFT</span>
              </div>
              
              <div className="h-px w-16 bg-[#00F0FF]"></div>
              
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-[#00F0FF] flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-[#050505]" />
                </div>
                <span className="text-sm font-bold text-white">SUBMITTED</span>
              </div>
              
              <div className="h-px w-16 bg-white/20"></div>
              
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="text-[#A1A1AA]">3</span>
                </div>
                <span className="text-sm text-[#A1A1AA]">REVIEW</span>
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
                className="bg-[#00F0FF] text-[#050505] hover:bg-[#00F0FF]/90 px-8 py-6 text-base font-bold w-full sm:w-auto"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Back to Dashboard
              </Button>
              
              <Button
                onClick={() => navigate('/submissions')}
                data-testid="view-submission-details-btn"
                variant="outline"
                className="bg-transparent border-white/20 text-white hover:bg-white/5 px-8 py-6 w-full sm:w-auto"
              >
                View Submission Details
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-white/10"
            >
              <div className="text-left bg-white/5 border border-white/10 rounded-lg p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-[#00F0FF]/10 rounded flex items-center justify-center">
                    <svg className="w-5 h-5 text-[#00F0FF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="font-bold" style={{ fontFamily: 'Outfit, sans-serif' }}>EMAIL CONFIRMATION</h3>
                </div>
                <p className="text-sm text-[#A1A1AA]">
                  A detailed receipt and copy of your briefing has been sent to your registered editorial email.
                </p>
              </div>

              <div className="text-left bg-white/5 border border-white/10 rounded-lg p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-[#00F0FF]/10 rounded flex items-center justify-center">
                    <svg className="w-5 h-5 text-[#00F0FF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 className="font-bold" style={{ fontFamily: 'Outfit, sans-serif' }}>PROCESSING TIME</h3>
                </div>
                <p className="text-sm text-[#A1A1AA]">
                  The production team typically reviews new ad briefs within 2-4 business hours during standard operation.
                </p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>

      <footer className="border-t border-white/5 py-8 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-sm text-[#A1A1AA]">
            © 2024 TAG. | EDITORIAL SYSTEMS
          </p>
        </div>
      </footer>
    </div>
  );
};

export default ThankYou;