import { useState, useRef, useEffect } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { Eye, Code, Copy, Check } from 'lucide-react';

export default function RightPanel({ htmlOutput, status }) {
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef(null);

  useEffect(() => {
    if (iframeRef.current && htmlOutput) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(htmlOutput);
        doc.close();
      }
    }
  }, [htmlOutput]);

  const handleCopy = () => {
    if (!htmlOutput) return;
    navigator.clipboard.writeText(htmlOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isProcessing = ['queued', 'analyzing', 'generating', 'validating'].includes(status);

  return (
    <div className="flex-1 h-full bg-[#111111] flex flex-col overflow-hidden">
      <Tabs defaultValue="preview" className="flex flex-col h-full">
        <TabsList className="flex w-full border-b border-[#2A2A2A] bg-[#050505] h-12 shrink-0 rounded-none p-0">
          <TabsTrigger
            value="preview"
            data-testid="preview-tab-trigger"
            className="flex-1 h-full flex items-center justify-center font-mono text-xs uppercase tracking-widest text-[#888888] border-b-2 border-transparent data-[state=active]:text-[#FF4400] data-[state=active]:border-[#FF4400] rounded-none bg-transparent hover:bg-[#111111] data-[state=active]:bg-transparent data-[state=active]:shadow-none gap-2"
          >
            <Eye size={14} />
            Preview
          </TabsTrigger>
          <TabsTrigger
            value="code"
            data-testid="code-tab-trigger"
            className="flex-1 h-full flex items-center justify-center font-mono text-xs uppercase tracking-widest text-[#888888] border-b-2 border-transparent data-[state=active]:text-[#FF4400] data-[state=active]:border-[#FF4400] rounded-none bg-transparent hover:bg-[#111111] data-[state=active]:bg-transparent data-[state=active]:shadow-none gap-2"
          >
            <Code size={14} />
            Code
          </TabsTrigger>
        </TabsList>

        {/* Preview Tab */}
        <TabsContent value="preview" className="flex-1 m-0 overflow-hidden">
          <div data-testid="iframe-preview-container" className="w-full h-full bg-[#FAFAFA] p-0 flex flex-col">
            {htmlOutput ? (
              <iframe
                ref={iframeRef}
                title="HTML Preview"
                className="preview-iframe w-full flex-1"
                sandbox="allow-scripts"
                data-testid="preview-iframe"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-4">
                {isProcessing ? (
                  <>
                    <div className="w-8 h-8 border-2 border-[#FF4400] border-t-transparent rounded-full animate-spin" />
                    <span className="font-mono text-xs text-[#888888] uppercase tracking-wider">
                      Generating preview...
                    </span>
                  </>
                ) : (
                  <>
                    <Eye size={32} className="text-[#CCCCCC]" />
                    <span className="font-mono text-xs text-[#999999] uppercase tracking-wider text-center px-8">
                      Upload an image to see the generated HTML preview
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Code Tab */}
        <TabsContent value="code" className="flex-1 m-0 overflow-hidden">
          <div data-testid="code-view-container" className="w-full h-full bg-[#0A0A0A] flex flex-col relative">
            {htmlOutput ? (
              <>
                <div className="absolute top-3 right-3 z-10">
                  <button
                    onClick={handleCopy}
                    data-testid="copy-code-btn"
                    className="rounded-none bg-[#111111] border border-[#2A2A2A] p-2 hover:border-[#FF4400] flex items-center gap-2"
                  >
                    {copied ? (
                      <Check size={14} className="text-[#00FF66]" />
                    ) : (
                      <Copy size={14} className="text-[#888888]" />
                    )}
                    <span className="font-mono text-[10px] text-[#888888] uppercase">
                      {copied ? 'Copied' : 'Copy'}
                    </span>
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-6">
                  <pre className="code-block text-[#FAFAFA]">
                    {htmlOutput}
                  </pre>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-4">
                {isProcessing ? (
                  <>
                    <div className="w-8 h-8 border-2 border-[#FF4400] border-t-transparent rounded-full animate-spin" />
                    <span className="font-mono text-xs text-[#888888] uppercase tracking-wider">
                      Generating code...
                    </span>
                  </>
                ) : (
                  <>
                    <Code size={32} className="text-[#555555]" />
                    <span className="font-mono text-xs text-[#555555] uppercase tracking-wider text-center px-8">
                      Generated HTML code will appear here
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
