import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Upload, Sparkles, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const BriefingForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const assetName = location.state?.asset || 'Magazine Ads';
  const category = location.state?.category || 'print';
  const multiFormFlow = location.state?.multiFormFlow || false;
  const selectedAssets = location.state?.selectedAssets || [];
  const currentIndex = location.state?.currentIndex || 0;
  const totalForms = location.state?.totalForms || 1;

  const [formData, setFormData] = useState({
    parentAssetCode: '',
    assetCode: '',
    deliveryDate: '',
    smpcReference: '',
    finishedSize: 'A4 Full Page',
    bleedNeeded: 'Yes (3mm)',
    colorMode: 'CMYK',
    aspectRatio: 'Portrait',
    liveHeight: '297',
    liveWidth: '210',
    finalFileType: 'PDF/X-1a (Preferred)',
    additionalInstructions: '',
  });

  const handleInputChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (multiFormFlow && currentIndex < totalForms - 1) {
      // More forms to fill, go to next one
      navigate('/multi-form-flow', {
        state: {
          selectedAssets,
          currentIndex: currentIndex + 1,
        },
      });
    } else {
      // Last form or single form, go to thank you
      navigate('/thank-you', { state: { formData, assetName, multiForm: multiFormFlow, totalForms } });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900 pb-16">
      <Navbar />
      
      <div className="pt-32 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <Button
              variant="ghost"
              onClick={() => {
                if (multiFormFlow && currentIndex > 0) {
                  navigate('/multi-form-flow', {
                    state: { selectedAssets, currentIndex: currentIndex - 1 },
                  });
                } else {
                  navigate(multiFormFlow ? '/combined-asset-selection' : '/asset-selection');
                }
              }}
              data-testid="back-button"
              className="mb-4 text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {multiFormFlow && currentIndex > 0 ? 'Back to Previous Form' : 'Back to Asset Selection'}
            </Button>
            
            {multiFormFlow && (
              <div className="mb-6 inline-flex items-center gap-2 px-4 py-2 bg-purple-50 border border-purple-200 rounded-full">
                <span className="text-sm font-medium text-purple-700">
                  Form {currentIndex + 1} of {totalForms}
                </span>
                <span className="text-xs text-purple-600">
                  • {assetName}
                </span>
              </div>
            )}
            
            <div className="inline-flex items-center px-4 py-2 bg-emerald-50 rounded-full mb-4 text-sm font-medium text-emerald-600">
              PRINT • {assetName.toUpperCase()}
            </div>
            <h1
              className="text-5xl sm:text-6xl font-bold mb-4 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              {assetName} Briefing Form
            </h1>
            <p
              className="text-lg text-gray-600"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Please provide the technical specifications and asset details for your print placement.
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                CORE IDENTIFICATION
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="parentAssetCode" className="text-gray-600 mb-2 block text-sm">
                    Parent Asset Code
                  </Label>
                  <Input
                    id="parentAssetCode"
                    data-testid="parent-asset-code"
                    placeholder="ML-2024-CORE"
                    value={formData.parentAssetCode}
                    onChange={(e) => handleInputChange('parentAssetCode', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                  />
                </div>
                
                <div>
                  <Label htmlFor="assetCode" className="text-gray-600 mb-2 block text-sm">
                    Asset Code to be Updated
                  </Label>
                  <Input
                    id="assetCode"
                    data-testid="asset-code"
                    placeholder="ML-2024-AD-01"
                    value={formData.assetCode}
                    onChange={(e) => handleInputChange('assetCode', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                  />
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              <div className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm">
                <h2
                  className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                  style={{ fontFamily: 'Outfit, sans-serif' }}
                >
                  TECHNICAL SPECIFICATIONS
                </h2>
                
                <div className="space-y-6">
                  <div>
                    <Label htmlFor="finishedSize" className="text-gray-600 mb-2 block text-sm">
                      Finished Size
                    </Label>
                    <Select
                      value={formData.finishedSize}
                      onValueChange={(value) => handleInputChange('finishedSize', value)}
                    >
                      <SelectTrigger
                        id="finishedSize"
                        data-testid="finished-size"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="A4 Full Page">A4 Full Page</SelectItem>
                        <SelectItem value="A3 Double Spread">A3 Double Spread</SelectItem>
                        <SelectItem value="Letter Size">Letter Size</SelectItem>
                        <SelectItem value="Tabloid">Tabloid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <Label htmlFor="liveHeight" className="text-gray-600 mb-2 block text-sm">
                        Live Height
                      </Label>
                      <div className="relative">
                        <Input
                          id="liveHeight"
                          data-testid="live-height"
                          type="number"
                          value={formData.liveHeight}
                          onChange={(e) => handleInputChange('liveHeight', e.target.value)}
                          className="bg-white border-gray-300 text-gray-900 pr-12"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                          MM
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex-1">
                      <Label htmlFor="liveWidth" className="text-gray-600 mb-2 block text-sm">
                        Live Width
                      </Label>
                      <div className="relative">
                        <Input
                          id="liveWidth"
                          data-testid="live-width"
                          type="number"
                          value={formData.liveWidth}
                          onChange={(e) => handleInputChange('liveWidth', e.target.value)}
                          className="bg-white border-gray-300 text-gray-900 pr-12"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                          MM
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label className="text-gray-600 mb-2 block text-sm">Bleed Needed?</Label>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => handleInputChange('bleedNeeded', 'Yes (3mm)')}
                        data-testid="bleed-yes"
                        className={`flex-1 py-2 px-4 rounded border transition-all ${
                          formData.bleedNeeded === 'Yes (3mm)'
                            ? 'bg-blue-600 text-white border-blue-600 font-bold'
                            : 'bg-white text-gray-900 border-gray-300 hover:border-blue-400'
                        }`}
                      >
                        Yes (3mm)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInputChange('bleedNeeded', 'No')}
                        data-testid="bleed-no"
                        className={`flex-1 py-2 px-4 rounded border transition-all ${
                          formData.bleedNeeded === 'No'
                            ? 'bg-gray-900 text-white border-gray-900 font-bold'
                            : 'bg-white text-gray-900 border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>

                  <div>
                    <Label className="text-gray-600 mb-2 block text-sm">Colors</Label>
                    <div className="flex gap-2">
                      {['CMYK', 'RGB', 'Pantone', 'B&W'].map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => handleInputChange('colorMode', color)}
                          data-testid={`color-${color.toLowerCase()}`}
                          className={`px-4 py-2 rounded border text-sm transition-all ${
                            formData.colorMode === color
                              ? 'bg-blue-600 text-white border-blue-600 font-bold'
                              : 'bg-white text-gray-900 border-gray-300 hover:border-blue-400'
                          }`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label className="text-gray-600 mb-2 block text-sm">Aspect Ratio</Label>
                    <div className="flex gap-4">
                      {['Portrait', 'Landscape'].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => handleInputChange('aspectRatio', ratio)}
                          data-testid={`aspect-${ratio.toLowerCase()}`}
                          className={`flex-1 py-2 px-4 rounded border transition-all ${
                            formData.aspectRatio === ratio
                              ? 'bg-gray-900 text-white border-gray-900 font-bold'
                              : 'bg-white text-gray-900 border-gray-300 hover:border-gray-400'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="finalFileType" className="text-gray-600 mb-2 block text-sm">
                      Final File Type
                    </Label>
                    <Select
                      value={formData.finalFileType}
                      onValueChange={(value) => handleInputChange('finalFileType', value)}
                    >
                      <SelectTrigger
                        id="finalFileType"
                        data-testid="final-file-type"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="PDF/X-1a (Preferred)">PDF/X-1a (Preferred)</SelectItem>
                        <SelectItem value="PDF/X-4">PDF/X-4</SelectItem>
                        <SelectItem value="TIFF">TIFF</SelectItem>
                        <SelectItem value="EPS">EPS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-8">
                <div className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm">
                  <h2
                    className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    TIMELINE & FULFILLMENT
                  </h2>
                  
                  <div className="space-y-6">
                    <div>
                      <Label htmlFor="deliveryDate" className="text-gray-600 mb-2 block text-sm">
                        Expected Delivery Date
                      </Label>
                      <Input
                        id="deliveryDate"
                        data-testid="delivery-date"
                        type="date"
                        value={formData.deliveryDate}
                        onChange={(e) => handleInputChange('deliveryDate', e.target.value)}
                        className="bg-white border-gray-300 text-gray-900"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="smpcReference" className="text-gray-600 mb-2 block text-sm">
                        SMPC / ISI Reference
                      </Label>
                      <Input
                        id="smpcReference"
                        data-testid="smpc-reference"
                        placeholder="Ref-990-22"
                        value={formData.smpcReference}
                        onChange={(e) => handleInputChange('smpcReference', e.target.value)}
                        className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h2
                      className="text-xl font-bold tracking-tight text-gray-900"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      AI COPILOT
                    </h2>
                    <Sparkles className="w-5 h-5 text-blue-600" />
                  </div>
                  
                  <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-4">
                    <p className="text-sm text-blue-700 font-medium">
                      Suggested Specs
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Based on "A4" input: Recommend 300 DPI, CMYK (FOGRA39) profile for best print results.
                    </p>
                  </div>

                  <div className="bg-gray-50 border border-gray-200 rounded p-4">
                    <p className="text-sm text-gray-900 font-medium">Color Check</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Ensure all brand Cobalt accents are converted to Spot colors for high-end gloss finish.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                REFERENCE MATERIALS
              </h2>
              
              <div
                data-testid="upload-area"
                className="border-2 border-dashed border-gray-300 hover:border-blue-400 rounded-lg p-12 text-center cursor-pointer transition-colors group"
              >
                <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
                <p className="text-lg font-medium mb-2 text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  Drag and drop assets here
                </p>
                <p className="text-sm text-gray-600">
                  High-resolution brand logos, fonts, or existing mockups (Max 500MB)
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                ADDITIONAL PRODUCTION INSTRUCTIONS
              </h2>
              
              <Textarea
                data-testid="additional-instructions"
                placeholder="Mention specific finishing details like UV spot, foil, or specific paper stock requirements..."
                value={formData.additionalInstructions}
                onChange={(e) => handleInputChange('additionalInstructions', e.target.value)}
                className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 min-h-[120px]"
              />
            </motion.div>

            <div className="flex items-center justify-end gap-4 pt-8">
              <Button
                type="button"
                variant="outline"
                data-testid="save-draft-btn"
                className="bg-white border-gray-300 text-gray-900 hover:bg-gray-50 px-8 py-6"
              >
                Save as Draft
              </Button>
              
              <Button
                type="submit"
                data-testid="submit-briefing-btn"
                className="bg-blue-600 text-white hover:bg-blue-700 px-10 py-6 text-base font-bold"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Submit Briefing →
              </Button>
            </div>
          </form>
        </div>
      </div>

      <footer className="border-t border-gray-200 py-8 px-6 mt-16">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-8 text-sm text-gray-500">
          <a href="#" className="hover:text-gray-900 transition-colors">PRIVACY POLICY</a>
          <a href="#" className="hover:text-gray-900 transition-colors">TERMS OF SERVICE</a>
          <a href="#" className="hover:text-gray-900 transition-colors">SUPPORT</a>
        </div>
      </footer>
    </div>
  );
};

export default BriefingForm;