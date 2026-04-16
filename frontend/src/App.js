import { useState, useCallback, useEffect, useRef } from 'react';
import '@/App.css';
import axios from 'axios';
import Header from './components/Header';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [currentJobId, setCurrentJobId] = useState(null);
  const [jobData, setJobData] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const pollingRef = useRef(null);

  // Poll job status
  const pollJob = useCallback(async (jobId) => {
    try {
      const res = await axios.get(`${API}/result/${jobId}`);
      const data = res.data;
      setJobData(data);

      if (data.status === 'complete' || data.status === 'error') {
        setIsProcessing(false);
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        // Refresh history
        fetchHistory();
      }
    } catch (err) {
      console.error('Poll error:', err);
    }
  }, []);

  // Fetch history
  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API}/history`);
      setHistory(res.data);
    } catch (err) {
      console.error('History fetch error:', err);
    }
  };

  // Upload handler
  const handleUpload = useCallback(async (file) => {
    // Clear previous polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    setIsProcessing(true);
    setJobData(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await axios.post(`${API}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data.error) {
        setJobData({ status: 'error', error: res.data.error, pipeline_step: 'Upload failed' });
        setIsProcessing(false);
        return;
      }

      const jobId = res.data.job_id;
      setCurrentJobId(jobId);
      setJobData({
        status: 'queued',
        pipeline_step: 'Queued for processing...',
        structured_json: null,
        html_output: null,
        qc_report: null,
        error: null
      });

      // Start polling
      pollingRef.current = setInterval(() => pollJob(jobId), 2000);
    } catch (err) {
      console.error('Upload error:', err);
      setJobData({
        status: 'error',
        error: err.response?.data?.error || 'Upload failed. Check backend connection.',
        pipeline_step: 'Upload failed'
      });
      setIsProcessing(false);
    }
  }, [pollJob]);

  // Select from history
  const handleSelectHistory = useCallback(async (jobId) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    setCurrentJobId(jobId);
    setShowHistory(false);

    try {
      const res = await axios.get(`${API}/result/${jobId}`);
      setJobData(res.data);
      const isActive = ['queued', 'analyzing', 'generating', 'validating'].includes(res.data.status);
      setIsProcessing(isActive);
      if (isActive) {
        pollingRef.current = setInterval(() => pollJob(jobId), 2000);
      }
    } catch (err) {
      console.error('History select error:', err);
    }
  }, [pollJob]);

  // Fetch history on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  return (
    <div className="h-screen w-full overflow-hidden bg-[#050505] text-[#FAFAFA] flex flex-col font-body" data-testid="app-container">
      <Header
        currentJobId={currentJobId}
        currentJobStatus={jobData?.status}
        onToggleHistory={() => setShowHistory(!showHistory)}
        showHistory={showHistory}
      />
      <div className="flex flex-1 h-[calc(100vh-3.5rem)] overflow-hidden">
        <LeftPanel
          onUpload={handleUpload}
          jobData={jobData}
          isProcessing={isProcessing}
          showHistory={showHistory}
          history={history}
          onSelectHistory={handleSelectHistory}
          currentJobId={currentJobId}
        />
        <RightPanel
          htmlOutput={jobData?.html_output}
          status={jobData?.status}
        />
      </div>
    </div>
  );
}

export default App;
