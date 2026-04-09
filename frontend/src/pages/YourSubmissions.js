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
      statusColor: 'text-[#00F0FF]',
    },
    {
      assetCode: 'ARC-24-002',
      name: 'Modernist Home Series - Interior',
      description: 'Matte Full Page Layout',
      deliveryDate: 'Nov 04, 2024',
      status: 'IN REVIEW',
      statusColor: 'text-[#00F0FF]',
    },
    {
      assetCode: 'GQ-24-519',
      name: 'Luxury Timepiece Feature',
      description: 'Back Cover Specialized Inks',
      deliveryDate: 'Dec 01, 2024',
      status: 'PENDING',
      statusColor: 'text-yellow-400',
    },
    {
      assetCode: 'ELLE-24-015',
      name: 'Spring Accessories Preview',
      description: 'Standard Full Page',
      deliveryDate: 'Oct 28, 2024',
      status: 'COMPLETED',
      statusColor: 'text-[#00F0FF]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Navbar />
      
      <div className="pt-32 pb-16 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-sm text-[#00F0FF] mb-2 tracking-widest">EDITORIAL ARCHIVE</div>
              <h1
                className="text-5xl font-bold tracking-tight"
                style={{ fontFamily: 'Outfit, sans-serif' }}
                data-testid="submissions-heading"
              >
                Your Submissions
              </h1>
              <p
                className="text-[#A1A1AA] mt-2"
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
                className="bg-transparent border-white/20 text-white hover:bg-white/5"
              >
                <Download className="w-4 h-4 mr-2" />
                EXPORT CSV
              </Button>
              
              <Button
                onClick={() => navigate('/')}
                data-testid="new-briefing-btn"
                className="bg-[#00F0FF] text-[#050505] hover:bg-[#00F0FF]/90 font-bold"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                <Plus className="w-4 h-4 mr-2" />
                NEW BRIEFING
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-4 mb-8">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#A1A1AA]" />
              <Input
                data-testid="search-input"
                placeholder="Search by briefing name or asset code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-[#121212] border-white/10 text-white placeholder:text-[#A1A1AA]/50"
              />
            </div>
            
            <Select defaultValue="all">
              <SelectTrigger
                data-testid="status-filter"
                className="w-48 bg-[#121212] border-white/10 text-white"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#121212] border-white/10 text-white">
                <SelectItem value="all">ALL STATUS</SelectItem>
                <SelectItem value="completed">COMPLETED</SelectItem>
                <SelectItem value="review">IN REVIEW</SelectItem>
                <SelectItem value="pending">PENDING</SelectItem>
              </SelectContent>
            </Select>
            
            <Select defaultValue="all">
              <SelectTrigger
                data-testid="date-filter"
                className="w-48 bg-[#121212] border-white/10 text-white"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#121212] border-white/10 text-white">
                <SelectItem value="all">DATE RANGE</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="90days">Last 90 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="text-sm text-[#A1A1AA] mb-4">
            DISPLAYING <span className="text-white font-bold">12</span> OF <span className="text-white font-bold">48</span> RECORDS
          </div>

          <div className="bg-[#121212] border border-[#262626] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="submissions-table">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5">
                    <th className="text-left py-4 px-6 text-sm font-bold text-[#A1A1AA] tracking-wider">
                      ASSET CODE
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-[#A1A1AA] tracking-wider">
                      BRIEFING NAME
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-[#A1A1AA] tracking-wider">
                      DELIVERY DATE
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-bold text-[#A1A1AA] tracking-wider">
                      STATUS
                    </th>
                    <th className="text-right py-4 px-6 text-sm font-bold text-[#A1A1AA] tracking-wider">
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
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="inline-flex items-center px-3 py-1 bg-[#00F0FF]/10 border border-[#00F0FF]/20 rounded text-sm font-bold text-[#00F0FF]">
                          {submission.assetCode}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-bold" style={{ fontFamily: 'Outfit, sans-serif' }}>
                          {submission.name}
                        </div>
                        <div className="text-sm text-[#A1A1AA] mt-1">{submission.description}</div>
                      </td>
                      <td className="py-4 px-6 text-[#A1A1AA]">{submission.deliveryDate}</td>
                      <td className="py-4 px-6">
                        <div className={`inline-flex items-center gap-2 ${submission.statusColor} font-bold text-sm`}>
                          <div className={`w-2 h-2 rounded-full ${submission.statusColor === 'text-[#00F0FF]' ? 'bg-[#00F0FF]' : 'bg-yellow-400'}`}></div>
                          {submission.status}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            data-testid={`view-btn-${index}`}
                            className="p-2 hover:bg-white/10 rounded transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4 text-[#A1A1AA] hover:text-white" />
                          </button>
                          <button
                            data-testid={`copy-btn-${index}`}
                            className="p-2 hover:bg-white/10 rounded transition-colors"
                            title="Duplicate"
                          >
                            <Copy className="w-4 h-4 text-[#A1A1AA] hover:text-white" />
                          </button>
                          <button
                            data-testid={`edit-btn-${index}`}
                            className="p-2 hover:bg-white/10 rounded transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4 text-[#A1A1AA] hover:text-white" />
                          </button>
                          <button
                            data-testid={`delete-btn-${index}`}
                            className="p-2 hover:bg-red-500/10 rounded transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 text-[#A1A1AA] hover:text-red-400" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between py-4 px-6 border-t border-white/10">
              <Button
                variant="ghost"
                data-testid="previous-btn"
                className="text-[#A1A1AA] hover:text-white hover:bg-white/5"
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
                        ? 'bg-[#00F0FF] text-[#050505] font-bold'
                        : 'bg-transparent text-[#A1A1AA] hover:bg-white/5 hover:text-white'
                    } transition-colors`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              
              <Button
                variant="ghost"
                data-testid="next-btn"
                className="text-[#A1A1AA] hover:text-white hover:bg-white/5"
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
              className="bg-[#121212] border border-[#262626] rounded-lg p-8"
            >
              <div className="text-5xl font-bold mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
                128
              </div>
              <div className="text-sm text-[#A1A1AA] mb-2">TOTAL SUBMISSIONS</div>
              <div className="text-xs text-[#00F0FF]">+12% from previous quarter</div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-gradient-to-br from-[#00F0FF]/10 to-transparent border border-[#00F0FF]/20 rounded-lg p-8"
            >
              <div className="text-5xl font-bold mb-2 text-[#00F0FF]" style={{ fontFamily: 'Outfit, sans-serif' }}>
                14
              </div>
              <div className="text-sm text-white mb-2 font-bold">PENDING REVIEW</div>
              <div className="text-xs text-[#A1A1AA]">Average turnaround: 2.4 days</div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="bg-[#121212] border border-[#262626] rounded-lg p-8"
            >
              <div className="text-sm font-bold mb-3" style={{ fontFamily: 'Outfit, sans-serif' }}>
                TECHNICAL SUPPORT
              </div>
              <div className="text-sm text-[#A1A1AA] mb-4">
                Need help with bleed specifications or color profiles?
              </div>
              <a
                href="#"
                className="text-sm text-[#00F0FF] hover:underline font-medium"
              >
                ACCESS SPEC DOCUMENTATION →
              </a>
            </motion.div>
          </div>
        </div>
      </div>

      <footer className="border-t border-white/5 py-8 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-8 text-sm text-[#A1A1AA]">
          <span>© 2024 TAG. | EDITORIAL SYSTEMS</span>
          <a href="#" className="hover:text-white transition-colors">PRIVACY POLICY</a>
          <a href="#" className="hover:text-white transition-colors">TERMS OF SERVICE</a>
          <a href="#" className="hover:text-white transition-colors">SUPPORT</a>
        </div>
      </footer>
    </div>
  );
};

export default YourSubmissions;