import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import ImageCompare from "@/pages/ImageCompare";
import HtmlCompare from "@/pages/HtmlCompare";
import GifCompare from "@/pages/GifCompare";
import ResponsivePreview from "@/pages/ResponsivePreview";
import {
    ResponsiveEmailerPage,
    ResponsiveHtmlPage,
} from "@/pages/ResponsiveQC";
import AnimatedBanners from "@/pages/AnimatedBanners";
import BrandValidator from "@/pages/BrandValidator";
import BatchCompare from "@/pages/BatchCompare";
import FontDetect from "@/pages/FontDetect";
import Reports from "@/pages/Reports";
import ReportDetail from "@/pages/ReportDetail";

function App() {
    return (
        <div className="App">
            <BrowserRouter>
                <Routes>
                    <Route element={<Layout />}>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/compare/image" element={<ImageCompare />} />
                        <Route path="/compare/html" element={<HtmlCompare />} />
                        <Route path="/compare/gif" element={<GifCompare />} />
                        <Route path="/compare/responsive" element={<ResponsivePreview />} />
                        <Route path="/compare/responsive-emailer" element={<ResponsiveEmailerPage />} />
                        <Route path="/compare/responsive-html" element={<ResponsiveHtmlPage />} />
                        <Route path="/compare/animated-banners" element={<AnimatedBanners />} />
                        <Route path="/brand" element={<BrandValidator />} />
                        <Route path="/font" element={<FontDetect />} />
                        <Route path="/batch" element={<BatchCompare />} />
                        <Route path="/reports" element={<Reports />} />
                        <Route path="/reports/:id" element={<ReportDetail />} />
                    </Route>
                </Routes>
            </BrowserRouter>
            <Toaster
                theme="dark"
                position="bottom-right"
                toastOptions={{
                    style: {
                        background: "#141414",
                        border: "1px solid #262626",
                        color: "#fafafa",
                        fontFamily: "Inter, sans-serif",
                    },
                }}
            />
        </div>
    );
}

export default App;
