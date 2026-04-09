import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { Search, Download, Eye, Edit, Copy, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const YourSubmissions = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const submissions = [
    {
      assetCode: 'V06-24-001',
      name: 'Fall Fashion Collection 2024',
      description: 'High-Gloss Premium Double Spread',
      deliveryDate: 'Oct 12, 2024',
      status: 'COMPLETED',
      statusColor: 'text-blue-600',
      statusBg: 'bg-blue-600',
    },
    {
      assetCode: 'ARC-24-002',
      name: 'Modernist Home Series - Interior',
      description: 'Matte Full Page Layout',
      deliveryDate: 'Nov 04, 2024',
      status: 'IN REVIEW',
      statusColor: 'text-blue-600',
      statusBg: 'bg-blue-600',
    },
    {
      assetCode: 'GQ-24-519',
      name: 'Luxury Timepiece Feature',
      description: 'Back Cover Specialized Inks',
      deliveryDate: 'Dec 01, 2024',
      status: 'PENDING',
      statusColor: 'text-yellow-600',
      statusBg: 'bg-yellow-600',
    },
    {
      assetCode: 'ELLE-24-015',
      name: 'Spring Accessories Preview',
      description: 'Standard Full Page',
      deliveryDate: 'Oct 28, 2024',
      status: 'COMPLETED',
      statusColor: 'text-blue-600',
      statusBg: 'bg-blue-600',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900">
      <Navbar />
      
      <div className="pt-32 pb-16 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-sm text-blue-600 mb-2 tracking-widest font-semibold">EDITORIAL ARCHIVE</div>
              <h1
                className="text-5xl font-bold tracking-tight text-gray-900"
                style={{ fontFamily: 'Outfit, sans-serif' }}
                data-testid="submissions-heading"
              >
                Your Submissions
              </h1>
              <p
                className="text-gray-600 mt-2"
                style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
              >
                Review, track, and manage your editorial advertisement briefings.<br />
                Access historical technical specifications and delivery statuses.
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                data-testid="export-csv-btn"
                className="bg-white border-gray-300 text-gray-900 hover:bg-gray-50"
              >
                <Download className="w-4 h-4 mr-2" />
                EXPORT CSV
              </Button>
              
              <Button
                onClick={() => navigate('/')}
                data-testid="new-briefing-btn"
                className="bg-blue-600 text-white hover:bg-blue-700 font-bold"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                <Plus className="w-4 h-4 mr-2" />
                NEW BRIEFING
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-4 mb-8">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                data-testid="search-input"
                placeholder="Search by briefing name or asset code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
              />
            </div>
            
            <Select defaultValue="all">
              <SelectTrigger
                data-testid="status-filter"
                className="w-48 bg-white border-gray-300 text-gray-900"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-300 text-gray-900">
                <SelectItem value="all">ALL STATUS</SelectItem>
                <SelectItem value="completed">COMPLETED</SelectItem>
                <SelectItem value="review">IN REVIEW</SelectItem>
                <SelectItem value="pending">PENDING</SelectItem>
              </SelectContent>
            </Select>
            
            <Select defaultValue="all">
              <SelectTrigger
                data-testid="date-filter"
                className="w-48 bg-white border-gray-300 text-gray-900"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-300 text-gray-900">
                <SelectItem value="all">DATE RANGE</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="90days">Last 90 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="text-sm text-gray-600 mb-4">
            DISPLAYING <span className="text-gray-900 font-bold">12</span> OF <span className="text-gray-900 font-bold">48</span> RECORDS
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="submissions-table">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="text-left py-4 px-6 text-sm font-bold text-gray-700 tracking-wider">
                      ASSET CODE
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-gray-700 tracking-wider">
                      BRIEFING NAME
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-gray-700 tracking-wider">
                      DELIVERY DATE
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-gray-700 tracking-wider">
                      STATUS
                    </th>
                    <th className="text-right py-4 px-6 text-sm font-bold text-gray-700 tracking-wider">
                      ACTIONS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((submission, index) => (
                    <motion.tr
                      key={submission.assetCode}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      data-testid={`submission-row-${index}`}
                      className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="inline-flex items-center px-3 py-1 bg-blue-50 border border-blue-200 rounded text-sm font-bold text-blue-600">
                          {submission.assetCode}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-bold text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                          {submission.name}
                        </div>
                        <div className="text-sm text-gray-600 mt-1">{submission.description}</div>
                      </td>
                      <td className="py-4 px-6 text-gray-600">{submission.deliveryDate}</td>
                      <td className="py-4 px-6">
                        <div className={`inline-flex items-center gap-2 ${submission.statusColor} font-bold text-sm`}>
                          <div className={`w-2 h-2 rounded-full ${submission.statusBg}`}></div>
                          {submission.status}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            data-testid={`view-btn-${index}`}
                            className="p-2 hover:bg-gray-100 rounded transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4 text-gray-600 hover:text-gray-900" />
                          </button>
                          <button
                            data-testid={`copy-btn-${index}`}
                            className="p-2 hover:bg-gray-100 rounded transition-colors"
                            title="Duplicate"
                          >
                            <Copy className="w-4 h-4 text-gray-600 hover:text-gray-900" />
                          </button>
                          <button
                            data-testid={`edit-btn-${index}`}
                            className="p-2 hover:bg-gray-100 rounded transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4 text-gray-600 hover:text-gray-900" />
                          </button>
                          <button
                            data-testid={`delete-btn-${index}`}
                            className="p-2 hover:bg-red-50 rounded transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 text-gray-600 hover:text-red-600" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between py-4 px-6 border-t border-gray-200">
              <Button
                variant="ghost"
                data-testid="previous-btn"
                className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              >
                ← PREVIOUS
              </Button>
              
              <div className="flex items-center gap-2">
                {[1, 2, 3, '...', 8].map((page, index) => (
                  <button
                    key={index}
                    data-testid={`page-${page}-btn`}
                    className={`w-10 h-10 rounded ${
                      page === 1
                        ? 'bg-blue-600 text-white font-bold'
                        : 'bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    } transition-colors`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              
              <Button
                variant="ghost"
                data-testid="next-btn"
                className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              >
                NEXT →
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <div className="text-5xl font-bold mb-2 text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                128
              </div>
              <div className="text-sm text-gray-600 mb-2">TOTAL SUBMISSIONS</div>
              <div className="text-xs text-blue-600">+12% from previous quarter</div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-gradient-to-br from-blue-50 to-white border border-blue-200 rounded-lg p-8 shadow-sm"
            >
              <div className="text-5xl font-bold mb-2 text-blue-600" style={{ fontFamily: 'Outfit, sans-serif' }}>
                14
              </div>
              <div className="text-sm text-gray-900 mb-2 font-bold">PENDING REVIEW</div>
              <div className="text-xs text-gray-600">Average turnaround: 2.4 days</div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="bg-white border border-gray-200 rounded-lg p-8 shadow-sm"
            >
              <div className="text-sm font-bold mb-3 text-gray-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                TECHNICAL SUPPORT
              </div>
              <div className="text-sm text-gray-600 mb-4">
                Need help with bleed specifications or color profiles?
              </div>
              <a
                href="#"
                className="text-sm text-blue-600 hover:underline font-medium"
              >
                ACCESS SPEC DOCUMENTATION →
              </a>
            </motion.div>
          </div>
        </div>
      </div>

      <footer className="border-t border-gray-200 py-8 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-8 text-sm text-gray-500">
          <span>© 2024 TAG. | EDITORIAL SYSTEMS</span>
          <a href="#" className="hover:text-gray-900 transition-colors">PRIVACY POLICY</a>
          <a href="#" className="hover:text-gray-900 transition-colors">TERMS OF SERVICE</a>
          <a href="#" className="hover:text-gray-900 transition-colors">SUPPORT</a>
        </div>
      </footer>
    </div>
  );
};

export default YourSubmissions;