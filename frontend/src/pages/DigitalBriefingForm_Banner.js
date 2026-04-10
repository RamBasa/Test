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

const DigitalBriefingForm_Banner = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const assetName = location.state?.asset || 'Banner';
  const multiFormFlow = location.state?.multiFormFlow || false;
  const selectedAssets = location.state?.selectedAssets || [];
  const currentIndex = location.state?.currentIndex || 0;
  const totalForms = location.state?.totalForms || 1;

  const [formData, setFormData] = useState({
    assetTypes: [],
    artCreativeVariance: '',
    languages: [],
    publishers: [],
    dimensions: [],
    ctas: [],
    logo: null,
    finalDeliverableFormats: [],
    maxFileWeight: '',
    adServer: '',
    masterAssetsLink: null,
    copyDoc: null,
    urlCtaLinks: null,
    deliveryPlatforms: '',
    referenceFileLinks: '',
    assetLength: [],
    loopCount: '',
    backupAltImage: '',
    backupFileWeight: '',
    border: null,
    borderColorCode: '',
    acidTesting: 'No',
    crmTool: 'No',
    cmsTool: 'No',
    lmsTool: 'No',
  });

  const assetTypeOptions = [
    'Display Banner',
    'Social Static',
    'Animated HTML5',
    'Animated Gif'
  ];

  const languageOptions = [
    'EN_UK',
    'EN_US',
    'ES_SP',
    'FR',
    'DE',
    'IN-HI',
    'Other'
  ];

  const publisherOptions = [
    'Meta',
    'TikTok',
    'Instagram',
    'SnapChat',
    'YouTube',
    'Others'
  ];

  const dimensionOptions = [
    '300 x 250 px – Medium Rectangle',
    '728 x 90 px – Leaderboard',
    '160 x 600 px – Wide Skyscraper',
    '320 x 50 px – Mobile Leaderboard',
    '336 x 280 px – Large Rectangle',
    '300 x 600 px – Half Page',
    '970 x 250 px – Billboard',
    '250 x 250 px – Square',
    '200 x 200 px – Small Square',
    '468 x 60 px – Banner',
    '120 x 600 px – Skyscraper',
    '970 x 90 px – Large Leaderboard',
    '320 x 100 px – Large Mobile Banner'
  ];

  const ctaOptions = [
    'Learn More',
    'Try Now',
    'Shop Now',
    'Other'
  ];

  const deliverableFormatOptions = [
    'JPEG',
    'PNG',
    'Original Native Files'
  ];

  const assetLengthOptions = [
    '5s',
    '6s',
    '10s',
    '15s',
    '17s',
    '21s',
    '30s',
    '60s',
    'Other'
  ];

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
              DIGITAL • BANNER
            </div>
            <h1
              className="text-5xl sm:text-6xl font-bold mb-4 tracking-tight text-gray-900"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Banner Briefing Form
            </h1>
            <p
              className="text-lg text-gray-600"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              Please provide the specifications for your digital banner campaign.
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
                        <label
                          htmlFor={`asset-${option}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
                          {option}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="artCreativeVariance" className="text-gray-600 mb-2 block text-sm">
                    Art/Creative Variance
                  </Label>
                  <Select
                    value={formData.artCreativeVariance}
                    onValueChange={(value) => handleInputChange('artCreativeVariance', value)}
                  >
                    <SelectTrigger
                      id="artCreativeVariance"
                      data-testid="art-creative-variance"
                      className="bg-white border-gray-300 text-gray-900"
                    >
                      <SelectValue placeholder="Select variance" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-300 text-gray-900">
                      <SelectItem value="variance-1">Variance 1</SelectItem>
                      <SelectItem value="variance-2">Variance 2</SelectItem>
                      <SelectItem value="variance-3">Variance 3</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </motion.div>

            {/* Language & Publishing */}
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
                LANGUAGE & PUBLISHING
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
                        <label
                          htmlFor={`lang-${lang}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
                          {lang}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Publisher <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-3 gap-3">
                    {publisherOptions.map((publisher) => (
                      <div key={publisher} className="flex items-center space-x-2">
                        <Checkbox
                          id={`pub-${publisher}`}
                          checked={formData.publishers.includes(publisher)}
                          onCheckedChange={() => handleMultiSelectChange('publishers', publisher)}
                          data-testid={`publisher-${publisher.toLowerCase()}`}
                        />
                        <label
                          htmlFor={`pub-${publisher}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
                          {publisher}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Dimensions & Design */}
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
                DIMENSIONS & DESIGN
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Asset Dimension <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto border border-gray-200 rounded p-4">
                    {dimensionOptions.map((dimension) => (
                      <div key={dimension} className="flex items-center space-x-2">
                        <Checkbox
                          id={`dim-${dimension}`}
                          checked={formData.dimensions.includes(dimension)}
                          onCheckedChange={() => handleMultiSelectChange('dimensions', dimension)}
                          data-testid={`dimension-${dimension.split('–')[0].trim()}`}
                        />
                        <label
                          htmlFor={`dim-${dimension}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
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
                        <label
                          htmlFor={`cta-${cta}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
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

            {/* Deliverables & Technical Specs */}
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
                DELIVERABLES & TECHNICAL SPECS
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Final Deliverable Format <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-3 gap-3">
                    {deliverableFormatOptions.map((format) => (
                      <div key={format} className="flex items-center space-x-2">
                        <Checkbox
                          id={`format-${format}`}
                          checked={formData.finalDeliverableFormats.includes(format)}
                          onCheckedChange={() => handleMultiSelectChange('finalDeliverableFormats', format)}
                          data-testid={`format-${format.toLowerCase().replace(/\s+/g, '-')}`}
                        />
                        <label
                          htmlFor={`format-${format}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
                          {format}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="maxFileWeight" className="text-gray-600 mb-2 block text-sm">
                      Max File Weight
                    </Label>
                    <Select
                      value={formData.maxFileWeight}
                      onValueChange={(value) => handleInputChange('maxFileWeight', value)}
                    >
                      <SelectTrigger
                        id="maxFileWeight"
                        data-testid="max-file-weight"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue placeholder="Select file weight" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="<200kb">&lt;200KB</SelectItem>
                        <SelectItem value="<500kb">&lt;500KB</SelectItem>
                        <SelectItem value="<20mb">&lt;20MB</SelectItem>
                        <SelectItem value="others">Others</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="adServer" className="text-gray-600 mb-2 block text-sm">
                      Ad Server
                    </Label>
                    <Select
                      value={formData.adServer}
                      onValueChange={(value) => handleInputChange('adServer', value)}
                    >
                      <SelectTrigger
                        id="adServer"
                        data-testid="ad-server"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue placeholder="Select ad server" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="flash-talking">Flash Talking</SelectItem>
                        <SelectItem value="google-studio">Google Studio</SelectItem>
                        <SelectItem value="gen-studio">Gen Studio</SelectItem>
                        <SelectItem value="others">Others</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Assets & Links */}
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

            {/* Animation & Display Settings */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                ANIMATION & DISPLAY SETTINGS
              </h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-gray-600 mb-3 block text-sm font-medium">
                    Asset Length
                  </Label>
                  <div className="grid grid-cols-5 gap-3">
                    {assetLengthOptions.map((length) => (
                      <div key={length} className="flex items-center space-x-2">
                        <Checkbox
                          id={`length-${length}`}
                          checked={formData.assetLength.includes(length)}
                          onCheckedChange={() => handleMultiSelectChange('assetLength', length)}
                          data-testid={`length-${length.toLowerCase()}`}
                        />
                        <label
                          htmlFor={`length-${length}`}
                          className="text-sm text-gray-700 cursor-pointer"
                        >
                          {length}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-6">
                  <div>
                    <Label htmlFor="loopCount" className="text-gray-600 mb-2 block text-sm">
                      Loop Count
                    </Label>
                    <Select
                      value={formData.loopCount}
                      onValueChange={(value) => handleInputChange('loopCount', value)}
                    >
                      <SelectTrigger
                        id="loopCount"
                        data-testid="loop-count"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue placeholder="Select loops" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="0">0</SelectItem>
                        <SelectItem value="1">1</SelectItem>
                        <SelectItem value="2">2</SelectItem>
                        <SelectItem value="3">3</SelectItem>
                        <SelectItem value="4">4</SelectItem>
                        <SelectItem value="5">5</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="backupAltImage" className="text-gray-600 mb-2 block text-sm">
                      Backup/Alt Image
                    </Label>
                    <Select
                      value={formData.backupAltImage}
                      onValueChange={(value) => handleInputChange('backupAltImage', value)}
                    >
                      <SelectTrigger
                        id="backupAltImage"
                        data-testid="backup-alt-image"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue placeholder="Select option" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="yes">Yes</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="backupFileWeight" className="text-gray-600 mb-2 block text-sm">
                      Backup File Weight
                    </Label>
                    <Select
                      value={formData.backupFileWeight}
                      onValueChange={(value) => handleInputChange('backupFileWeight', value)}
                    >
                      <SelectTrigger
                        id="backupFileWeight"
                        data-testid="backup-file-weight"
                        className="bg-white border-gray-300 text-gray-900"
                      >
                        <SelectValue placeholder="Select weight" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-300 text-gray-900">
                        <SelectItem value="border-50kb">Border &gt; 50KB</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label className="text-gray-600 mb-2 block text-sm">
                      Border File Upload
                    </Label>
                    <FileUploadModal
                      trigger={
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full border-gray-300 text-gray-900 hover:bg-gray-50"
                          data-testid="border-upload-btn"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          {formData.border ? formData.border.name : 'Upload Border'}
                        </Button>
                      }
                      title="Upload Border"
                      description="Upload border asset file"
                      onFileSelect={(file) => handleFileSelect('border', file)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="borderColorCode" className="text-gray-600 mb-2 block text-sm">
                      Border Color Code
                    </Label>
                    <Input
                      id="borderColorCode"
                      data-testid="border-color-code"
                      placeholder="#000000"
                      value={formData.borderColorCode}
                      onChange={(e) => handleInputChange('borderColorCode', e.target.value)}
                      className="bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* System Requirements */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <h2
                className="text-2xl font-bold mb-6 tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                SYSTEM REQUIREMENTS
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="acidTesting" className="text-gray-600 mb-2 block text-sm font-medium">
                    Acid Testing Requirement
                  </Label>
                  <Select
                    value={formData.acidTesting}
                    onValueChange={(value) => handleInputChange('acidTesting', value)}
                  >
                    <SelectTrigger
                      id="acidTesting"
                      data-testid="acid-testing"
                      className="bg-white border-gray-300 text-gray-900"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-300 text-gray-900">
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="crmTool" className="text-gray-600 mb-2 block text-sm font-medium">
                    CRM Tool
                  </Label>
                  <Select
                    value={formData.crmTool}
                    onValueChange={(value) => handleInputChange('crmTool', value)}
                  >
                    <SelectTrigger
                      id="crmTool"
                      data-testid="crm-tool"
                      className="bg-white border-gray-300 text-gray-900"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-300 text-gray-900">
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                  </Select>
                  {formData.crmTool === 'Yes' && (
                    <Input
                      placeholder="Enter CRM tool link"
                      data-testid="crm-tool-link"
                      className="mt-2 bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                    />
                  )}
                </div>

                <div>
                  <Label htmlFor="cmsTool" className="text-gray-600 mb-2 block text-sm font-medium">
                    CMS Tool
                  </Label>
                  <Select
                    value={formData.cmsTool}
                    onValueChange={(value) => handleInputChange('cmsTool', value)}
                  >
                    <SelectTrigger
                      id="cmsTool"
                      data-testid="cms-tool"
                      className="bg-white border-gray-300 text-gray-900"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-300 text-gray-900">
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                  </Select>
                  {formData.cmsTool === 'Yes' && (
                    <Input
                      placeholder="Enter CMS tool link"
                      data-testid="cms-tool-link"
                      className="mt-2 bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                    />
                  )}
                </div>

                <div>
                  <Label htmlFor="lmsTool" className="text-gray-600 mb-2 block text-sm font-medium">
                    LMS Tool
                  </Label>
                  <Select
                    value={formData.lmsTool}
                    onValueChange={(value) => handleInputChange('lmsTool', value)}
                  >
                    <SelectTrigger
                      id="lmsTool"
                      data-testid="lms-tool"
                      className="bg-white border-gray-300 text-gray-900"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-300 text-gray-900">
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                  </Select>
                  {formData.lmsTool === 'Yes' && (
                    <Input
                      placeholder="Enter LMS tool link"
                      data-testid="lms-tool-link"
                      className="mt-2 bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                    />
                  )}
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

export default DigitalBriefingForm_Banner;