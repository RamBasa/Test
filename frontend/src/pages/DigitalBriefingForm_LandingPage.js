import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import FileUploadModal from '@/components/FileUploadModal';
import { Upload, Sparkles, FileText, ArrowLeft } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';

const DigitalBriefingForm_LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const assetName = location.state?.asset || 'Landing Page';
  const multiFormFlow = location.state?.multiFormFlow || false;
  const selectedAssets = location.state?.selectedAssets || [];
  const currentIndex = location.state?.currentIndex || 0;
  const totalForms = location.state?.totalForms || 1;

  const [formData, setFormData] = useState({
    assetTypes: [],
    artCreativeVariance: null,
    languages: [],
    dimensions: [],
    ctas: [],
    logo: null,
    finalDeliverableFormats: [],
    maxFileWeight: null,
    masterAssetsLink: null,
    copyDoc: null,
    urlCtaLinks: null,
    deliveryPlatforms: '',
    referenceFileLinks: '',
    acidTesting: 'Yes',
    crmTool: '',
    cmsTool: '',
    lmsTool: 'No',
  });

  const assetTypeOptions = ['Static', 'Responsive'];
  const languageOptions = ['EN_UK', 'EN_US', 'ES_SP', 'FR', 'DE', 'IN-HI', 'Other'];
  const dimensionOptions = ['Desktop', 'Mobile'];
  const ctaOptions = ['Learn More', 'Try Now', 'Shop Now', 'Other'];
  const deliverableFormatOptions = ['HTML package'];

  const handleMultiSelectChange = (field, value) => {
    setFormData(prev => {
      const currentValues = prev[field];
      if (currentValues.includes(value)) {
        return { ...prev, [field]: currentValues.filter(v => v !== value) };
      } else {
        return { ...prev, [field]: [...currentValues, value] };
      }
    });
  };

  const handleInputChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileSelect = (field, file) => {
    setFormData(prev => ({ ...prev, [field]: file }));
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
                  navigate(multiFormFlow ? '/combined-asset-selection' : '/digital-asset-selection');
                }
              }}
              data-testid="back-button"
              className="mb-4 text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {multiFormFlow && currentIndex > 0 ? 'Back to Previous Form' : 'Back to Asset Selection'}
            </Button>
            
            {multiFormFlow && (
              <div className="mb-6 inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-full">
                <span className="text-sm font-medium text-blue-700">
                  Form {currentIndex + 1} of {totalForms}
                </span>
                <span className="text-xs text-blue-600">
                  • {assetName}
                </span>
              </div>
            )}
            
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 rounded-full mb-4 text-sm font-medium text-blue-600">
              DIGITAL • LANDING PAGE
            </div>
            <h1
              className="text-5xl sm:text-6xl font-bold mb-4 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Landing Page Briefing Form
            </h1>
            <p
              className="text-lg text-gray-600"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Please provide the specifications for your landing page campaign.
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Asset Type & Creative Details */}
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
                ASSET TYPE & CREATIVE DETAILS
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Asset Type <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    {assetTypeOptions.map((option) => (
                      <div key={option} className="flex items-center space-x-2">
                        <Checkbox
                          id={`asset-${option}`}
                          checked={formData.assetTypes.includes(option)}
                          onCheckedChange={() => handleMultiSelectChange('assetTypes', option)}
                          data-testid={`asset-type-${option.toLowerCase().replace(/\s+/g, '-')}`}
                        />
                        <label htmlFor={`asset-${option}`} className="text-sm text-gray-700 cursor-pointer">
                          {option}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-2 block text-sm">
                    Art/Creative Variance
                  </Label>
                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50"
                        data-testid="art-creative-variance-btn"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        {formData.artCreativeVariance ? formData.artCreativeVariance.name : 'Upload Creative Variance'}
                      </Button>
                    }
                    title="Upload Creative Variance"
                    description="Select your creative variance file"
                    onFileSelect={(file) => handleFileSelect('artCreativeVariance', file)}
                  />
                </div>
              </div>
            </motion.div>

            {/* Language & Dimensions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                LANGUAGE & DIMENSIONS
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Language / Market <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-3 gap-3">
                    {languageOptions.map((lang) => (
                      <div key={lang} className="flex items-center space-x-2">
                        <Checkbox
                          id={`lang-${lang}`}
                          checked={formData.languages.includes(lang)}
                          onCheckedChange={() => handleMultiSelectChange('languages', lang)}
                          data-testid={`language-${lang.toLowerCase()}`}
                        />
                        <label htmlFor={`lang-${lang}`} className="text-sm text-gray-700 cursor-pointer">
                          {lang}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Asset Dimension <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    {dimensionOptions.map((dimension) => (
                      <div key={dimension} className="flex items-center space-x-2">
                        <Checkbox
                          id={`dim-${dimension}`}
                          checked={formData.dimensions.includes(dimension)}
                          onCheckedChange={() => handleMultiSelectChange('dimensions', dimension)}
                          data-testid={`dimension-${dimension.toLowerCase()}`}
                        />
                        <label htmlFor={`dim-${dimension}`} className="text-sm text-gray-700 cursor-pointer">
                          {dimension}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    CTA (Call to Action) <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-4 gap-3">
                    {ctaOptions.map((cta) => (
                      <div key={cta} className="flex items-center space-x-2">
                        <Checkbox
                          id={`cta-${cta}`}
                          checked={formData.ctas.includes(cta)}
                          onCheckedChange={() => handleMultiSelectChange('ctas', cta)}
                          data-testid={`cta-${cta.toLowerCase().replace(/\s+/g, '-')}`}
                        />
                        <label htmlFor={`cta-${cta}`} className="text-sm text-gray-700 cursor-pointer">
                          {cta}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-2 block text-sm">
                    Logo Upload
                  </Label>
                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50"
                        data-testid="logo-upload-btn"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        {formData.logo ? formData.logo.name : 'Upload Logo'}
                      </Button>
                    }
                    title="Upload Logo"
                    description="Select your brand logo file"
                    onFileSelect={(file) => handleFileSelect('logo', file)}
                    accept="image/*"
                  />
                </div>
              </div>
            </motion.div>

            {/* Deliverables */}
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
                DELIVERABLES & FILE SPECS
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Final Deliverable Format <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="format-html"
                      checked={formData.finalDeliverableFormats.includes('HTML package')}
                      onCheckedChange={() => handleMultiSelectChange('finalDeliverableFormats', 'HTML package')}
                      data-testid="format-html-package"
                    />
                    <label htmlFor="format-html" className="text-sm text-gray-700 cursor-pointer">
                      HTML package
                    </label>
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-2 block text-sm">
                    Max File Weight
                  </Label>
                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50"
                        data-testid="max-file-weight-btn"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        {formData.maxFileWeight ? formData.maxFileWeight.name : 'Upload Max File Weight Details'}
                      </Button>
                    }
                    title="Max File Weight"
                    description="Upload file weight specifications"
                    onFileSelect={(file) => handleFileSelect('maxFileWeight', file)}
                  />
                </div>
              </div>
            </motion.div>

            {/* Assets & Links */}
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
                ASSETS & REFERENCE LINKS
              </h2>
              
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50 h-24"
                        data-testid="master-assets-btn"
                      >
                        <div className="flex flex-col items-center">
                          <FileText className="w-6 h-6 mb-2" />
                          <span className="text-sm">Master Assets Link</span>
                          {formData.masterAssetsLink && (
                            <span className="text-xs text-blue-600 mt-1">File attached</span>
                          )}
                        </div>
                      </Button>
                    }
                    title="Master Assets"
                    description="Upload master asset files"
                    onFileSelect={(file) => handleFileSelect('masterAssetsLink', file)}
                  />

                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50 h-24"
                        data-testid="copy-doc-btn"
                      >
                        <div className="flex flex-col items-center">
                          <FileText className="w-6 h-6 mb-2" />
                          <span className="text-sm">Copy Doc</span>
                          {formData.copyDoc && (
                            <span className="text-xs text-blue-600 mt-1">File attached</span>
                          )}
                        </div>
                      </Button>
                    }
                    title="Copy Document"
                    description="Upload copy documentation"
                    onFileSelect={(file) => handleFileSelect('copyDoc', file)}
                  />

                  <FileUploadModal
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-gray-300 text-gray-900 hover:bg-gray-50 h-24"
                        data-testid="url-cta-btn"
                      >
                        <div className="flex flex-col items-center">
                          <FileText className="w-6 h-6 mb-2" />
                          <span className="text-sm">URL/CTA Links</span>
                          {formData.urlCtaLinks && (
                            <span className="text-xs text-blue-600 mt-1">File attached</span>
                          )}
                        </div>
                      </Button>
                    }
                    title="URL/CTA Click Tags"
                    description="Upload click tag references"
                    onFileSelect={(file) => handleFileSelect('urlCtaLinks', file)}
                  />
                </div>

                <div>
                  <Label htmlFor="deliveryPlatforms" className="text-gray-600 mb-2 block text-sm">
                    Delivery Platforms and Links
                  </Label>
                  <Textarea
                    id="deliveryPlatforms"
                    data-testid="delivery-platforms"
                    placeholder="Enter delivery platform URLs (one per line)"
                    value={formData.deliveryPlatforms}
                    onChange={(e) => handleInputChange('deliveryPlatforms', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 min-h-[80px]"
                  />
                </div>

                <div>
                  <Label htmlFor="referenceFileLinks" className="text-gray-600 mb-2 block text-sm">
                    Reference File Links
                  </Label>
                  <Textarea
                    id="referenceFileLinks"
                    data-testid="reference-links"
                    placeholder="Enter reference file URLs (one per line)"
                    value={formData.referenceFileLinks}
                    onChange={(e) => handleInputChange('referenceFileLinks', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 min-h-[80px]"
                  />
                </div>
              </div>
            </motion.div>

            {/* System Requirements */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                SYSTEM REQUIREMENTS
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <Label className="text-gray-600 mb-2 block text-sm font-medium">
                    Acid Testing Requirement
                  </Label>
                  <p className="text-lg font-bold text-gray-900">Yes</p>
                </div>

                <div>
                  <Label htmlFor="crmTool" className="text-gray-600 mb-2 block text-sm font-medium">
                    CRM Tool
                  </Label>
                  <Input
                    id="crmTool"
                    data-testid="crm-tool"
                    placeholder="Enter CRM tool link"
                    value={formData.crmTool}
                    onChange={(e) => handleInputChange('crmTool', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                  />
                </div>

                <div>
                  <Label htmlFor="cmsTool" className="text-gray-600 mb-2 block text-sm font-medium">
                    CMS Tool
                  </Label>
                  <Input
                    id="cmsTool"
                    data-testid="cms-tool"
                    placeholder="Enter CMS tool link"
                    value={formData.cmsTool}
                    onChange={(e) => handleInputChange('cmsTool', e.target.value)}
                    className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                  />
                </div>

                <div className="p-4 bg-gray-50 rounded-lg">
                  <Label className="text-gray-600 mb-2 block text-sm font-medium">
                    LMS Tool
                  </Label>
                  <p className="text-lg font-bold text-gray-900">No</p>
                </div>
              </div>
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

export default DigitalBriefingForm_LandingPage;