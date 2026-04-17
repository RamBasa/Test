"""
QC Validation Tool - P1 Feature Tests (Delta)
Tests new P1 endpoints added in this iteration:
- GET /api/qc/health - vlm_enabled and vlm_model fields
- POST /api/qc/font - font detection with VLM disabled
- POST /api/qc/html - visual rendering with Playwright (reference_render_url, candidate_render_url, visual_similarity_ssim, visual_pixel_diff_ratio, visual_overlay_url)
- POST /api/qc/batch - batch upload with multiple file pairs
- GET /api/qc/batches - list batches
- GET /api/qc/batches/{batch_id} - get batch with embedded reports
- GET /api/qc/batches/{batch_id}/export.csv - CSV export
- GET /api/qc/batches/{batch_id}/export.pdf - PDF export
- Error handling: POST /api/qc/batch with mismatched counts should return 400
"""
import io
import os
import uuid

import cv2
import numpy as np
import pytest
import requests

# Get BASE_URL from environment - no default to fail fast if not set
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    raise ValueError("REACT_APP_BACKEND_URL environment variable not set")


# ============ Fixtures ============

@pytest.fixture(scope="session")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture
def test_image():
    """Generate a simple test image (100x100 blue square)"""
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    img[:, :] = (255, 0, 0)  # Blue in BGR
    cv2.rectangle(img, (20, 20), (80, 80), (0, 255, 0), -1)  # Green square
    return cv2.imencode(".png", img)[1].tobytes()


@pytest.fixture
def different_images():
    """Generate two different test images for batch testing"""
    # Reference: blue background with green square
    ref = np.zeros((100, 100, 3), dtype=np.uint8)
    ref[:, :] = (255, 0, 0)  # Blue
    cv2.rectangle(ref, (20, 20), (80, 80), (0, 255, 0), -1)  # Green square
    
    # Candidate: red background with yellow square (very different)
    cand = np.zeros((100, 100, 3), dtype=np.uint8)
    cand[:, :] = (0, 0, 255)  # Red
    cv2.rectangle(cand, (30, 30), (70, 70), (0, 255, 255), -1)  # Yellow square
    
    ref_bytes = cv2.imencode(".png", ref)[1].tobytes()
    cand_bytes = cv2.imencode(".png", cand)[1].tobytes()
    return ref_bytes, cand_bytes


@pytest.fixture
def html_pair_with_diff():
    """Generate two HTML files with a small difference for visual diff testing"""
    ref_html = """<!DOCTYPE html>
<html>
<head><title>Test Page</title></head>
<body style="background: white; padding: 20px;">
    <h1 style="color: blue;">Hello World</h1>
    <ul>
        <li>Item 1</li>
        <li>Item 2</li>
    </ul>
</body>
</html>"""
    
    cand_html = """<!DOCTYPE html>
<html>
<head><title>Test Page</title></head>
<body style="background: white; padding: 20px;">
    <h1 style="color: red;">Hello World</h1>
    <ul>
        <li>Item 1</li>
        <li>Item 2</li>
        <li>Item 3</li>
    </ul>
</body>
</html>"""
    return ref_html.encode(), cand_html.encode()


# ============ Health Check Tests (vlm_enabled, vlm_model) ============

class TestHealthVLMFields:
    """Test that health endpoint returns vlm_enabled and vlm_model fields"""
    
    def test_health_returns_vlm_enabled(self, api_client):
        """GET /api/qc/health returns vlm_enabled field"""
        response = api_client.get(f"{BASE_URL}/api/qc/health")
        assert response.status_code == 200
        
        data = response.json()
        assert "vlm_enabled" in data
        assert isinstance(data["vlm_enabled"], bool)
        # VLM is disabled by default (QC_ENABLE_VLM=0)
        assert data["vlm_enabled"] is False
    
    def test_health_returns_vlm_model(self, api_client):
        """GET /api/qc/health returns vlm_model field"""
        response = api_client.get(f"{BASE_URL}/api/qc/health")
        assert response.status_code == 200
        
        data = response.json()
        assert "vlm_model" in data
        # vlm_model can be None when VLM is disabled or a string when enabled


# ============ Font Detection Tests (VLM Disabled) ============

class TestFontDetectionVLMDisabled:
    """Test POST /api/qc/font when VLM is disabled"""
    
    def test_font_returns_200_with_vlm_disabled(self, api_client, test_image):
        """POST /api/qc/font should return 200 even when VLM is disabled"""
        files = {
            "image": ("test.png", io.BytesIO(test_image), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/font", files=files)
        assert response.status_code == 200
    
    def test_font_returns_vlm_available_false(self, api_client, test_image):
        """POST /api/qc/font should return vlm_available=false when VLM is disabled"""
        files = {
            "image": ("test.png", io.BytesIO(test_image), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/font", files=files)
        assert response.status_code == 200
        
        data = response.json()
        assert "vlm_available" in data
        assert data["vlm_available"] is False
    
    def test_font_returns_diagnostic_raw_string(self, api_client, test_image):
        """POST /api/qc/font should return a diagnostic raw string explaining VLM is disabled"""
        files = {
            "image": ("test.png", io.BytesIO(test_image), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/font", files=files)
        assert response.status_code == 200
        
        data = response.json()
        assert "raw" in data
        assert isinstance(data["raw"], str)
        # Should contain some diagnostic message about VLM being disabled
        assert len(data["raw"]) > 0
    
    def test_font_returns_empty_samples(self, api_client, test_image):
        """POST /api/qc/font should return samples=[] when VLM is disabled"""
        files = {
            "image": ("test.png", io.BytesIO(test_image), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/font", files=files)
        assert response.status_code == 200
        
        data = response.json()
        assert "samples" in data
        assert isinstance(data["samples"], list)
        assert len(data["samples"]) == 0
    
    def test_font_returns_image_url(self, api_client, test_image):
        """POST /api/qc/font should return image_url"""
        files = {
            "image": ("test.png", io.BytesIO(test_image), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/font", files=files)
        assert response.status_code == 200
        
        data = response.json()
        assert "image_url" in data
        assert data["image_url"].startswith("/api/uploads/")


# ============ HTML Visual Rendering Tests (Playwright) ============

class TestHtmlVisualRendering:
    """Test POST /api/qc/html visual rendering with Playwright"""
    
    def test_html_returns_visual_fields(self, api_client, html_pair_with_diff):
        """POST /api/qc/html should return visual rendering fields when Playwright renders successfully"""
        ref_bytes, cand_bytes = html_pair_with_diff
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Check visual rendering fields are present
        assert "reference_render_url" in payload
        assert "candidate_render_url" in payload
        assert "visual_similarity_ssim" in payload
        assert "visual_pixel_diff_ratio" in payload
        assert "visual_overlay_url" in payload
    
    def test_html_visual_render_urls_are_valid(self, api_client, html_pair_with_diff):
        """Rendered PNGs should be retrievable via /api/uploads/<filename>"""
        ref_bytes, cand_bytes = html_pair_with_diff
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Check URLs have correct format
        if payload.get("reference_render_url"):
            assert payload["reference_render_url"].startswith("/api/uploads/")
            assert payload["reference_render_url"].endswith(".png")
            
            # Try to fetch the rendered PNG
            png_url = f"{BASE_URL}{payload['reference_render_url']}"
            png_response = requests.get(png_url)
            assert png_response.status_code == 200
            # Verify it's a valid PNG (starts with PNG magic bytes)
            assert png_response.content[:8] == b'\x89PNG\r\n\x1a\n'
        
        if payload.get("candidate_render_url"):
            assert payload["candidate_render_url"].startswith("/api/uploads/")
            assert payload["candidate_render_url"].endswith(".png")
            
            # Try to fetch the rendered PNG
            png_url = f"{BASE_URL}{payload['candidate_render_url']}"
            png_response = requests.get(png_url)
            assert png_response.status_code == 200
            assert png_response.content[:8] == b'\x89PNG\r\n\x1a\n'
    
    def test_html_visual_ssim_is_float(self, api_client, html_pair_with_diff):
        """visual_similarity_ssim should be a float between 0 and 1"""
        ref_bytes, cand_bytes = html_pair_with_diff
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        if payload.get("visual_similarity_ssim") is not None:
            assert isinstance(payload["visual_similarity_ssim"], float)
            assert 0.0 <= payload["visual_similarity_ssim"] <= 1.0
    
    def test_html_visual_pixel_diff_ratio_is_float(self, api_client, html_pair_with_diff):
        """visual_pixel_diff_ratio should be a float between 0 and 1"""
        ref_bytes, cand_bytes = html_pair_with_diff
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        if payload.get("visual_pixel_diff_ratio") is not None:
            assert isinstance(payload["visual_pixel_diff_ratio"], float)
            assert 0.0 <= payload["visual_pixel_diff_ratio"] <= 1.0
    
    def test_html_visual_overlay_retrievable(self, api_client, html_pair_with_diff):
        """visual_overlay_url should be retrievable and be a valid PNG"""
        ref_bytes, cand_bytes = html_pair_with_diff
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        if payload.get("visual_overlay_url"):
            assert payload["visual_overlay_url"].startswith("/api/uploads/")
            assert payload["visual_overlay_url"].endswith(".png")
            
            # Try to fetch the overlay PNG
            png_url = f"{BASE_URL}{payload['visual_overlay_url']}"
            png_response = requests.get(png_url)
            assert png_response.status_code == 200
            assert png_response.content[:8] == b'\x89PNG\r\n\x1a\n'


# ============ Batch Upload Tests ============

class TestBatchUpload:
    """Test POST /api/qc/batch endpoint"""
    
    def test_batch_with_two_image_pairs(self, api_client, different_images):
        """POST /api/qc/batch with 2 image pairs should return batch with total=2"""
        ref_bytes, cand_bytes = different_images
        
        # Create 2 pairs of images
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image", "labels": "Pair1,Pair2"}
        
        response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        
        # Verify batch structure
        assert "id" in result
        assert "total" in result
        assert result["total"] == 2
        assert "passed" in result
        assert "failed" in result
        assert "average_score" in result
        assert "duration_ms" in result
        assert "report_ids" in result
        assert len(result["report_ids"]) == 2
    
    def test_batch_reports_have_batch_id(self, api_client, different_images):
        """Each report in batch should have batch_id set equal to the batch id"""
        ref_bytes, cand_bytes = different_images
        
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image", "labels": "TestLabel1,TestLabel2"}
        
        response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        batch_id = result["id"]
        
        # Fetch each report and verify batch_id
        for report_id in result["report_ids"]:
            report_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}")
            assert report_response.status_code == 200
            report = report_response.json()
            assert report.get("batch_id") == batch_id
    
    def test_batch_reports_have_labels(self, api_client, different_images):
        """Each report in batch should have label set"""
        ref_bytes, cand_bytes = different_images
        
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image", "labels": "LabelA,LabelB"}
        
        response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        
        # Fetch each report and verify label
        for i, report_id in enumerate(result["report_ids"]):
            report_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}")
            assert report_response.status_code == 200
            report = report_response.json()
            assert "label" in report
            # Labels should be "LabelA" or "LabelB"
            assert report["label"] in ["LabelA", "LabelB"]


# ============ Batch Listing Tests ============

class TestBatchListing:
    """Test GET /api/qc/batches endpoint"""
    
    def test_list_batches(self, api_client):
        """GET /api/qc/batches should list batches with total count"""
        response = api_client.get(f"{BASE_URL}/api/qc/batches")
        assert response.status_code == 200
        
        data = response.json()
        assert "batches" in data
        assert "total" in data
        assert isinstance(data["batches"], list)
    
    def test_batches_most_recent_first(self, api_client, different_images):
        """GET /api/qc/batches should return most recent first"""
        ref_bytes, cand_bytes = different_images
        
        # Create two batches
        batch_ids = []
        for i in range(2):
            files = [
                ("references", ("ref.png", io.BytesIO(ref_bytes), "image/png")),
                ("candidates", ("cand.png", io.BytesIO(cand_bytes), "image/png")),
            ]
            data = {"type": "image"}
            response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
            assert response.status_code == 200
            batch_ids.append(response.json()["id"])
        
        # List batches
        list_response = api_client.get(f"{BASE_URL}/api/qc/batches?limit=10")
        assert list_response.status_code == 200
        
        batches = list_response.json()["batches"]
        
        # Find our created batches in the list
        found_indices = []
        for bid in batch_ids:
            for i, b in enumerate(batches):
                if b["id"] == bid:
                    found_indices.append(i)
                    break
        
        # Second created batch should appear before first (lower index = more recent)
        if len(found_indices) == 2:
            assert found_indices[1] < found_indices[0], "Most recent batch should be first"


# ============ Get Single Batch Tests ============

class TestGetBatch:
    """Test GET /api/qc/batches/{batch_id} endpoint"""
    
    def test_get_batch_returns_embedded_reports(self, api_client, different_images):
        """GET /api/qc/batches/{batch_id} should return batch plus embedded reports array"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch with 2 pairs
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Get the batch
        get_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}")
        assert get_response.status_code == 200
        
        batch = get_response.json()
        assert batch["id"] == batch_id
        assert "reports" in batch
        assert isinstance(batch["reports"], list)
        assert len(batch["reports"]) == batch["total"]
    
    def test_get_nonexistent_batch_returns_404(self, api_client):
        """GET /api/qc/batches/{batch_id} with invalid ID should return 404"""
        fake_id = str(uuid.uuid4())
        response = api_client.get(f"{BASE_URL}/api/qc/batches/{fake_id}")
        assert response.status_code == 404


# ============ Batch CSV Export Tests ============

class TestBatchCSVExport:
    """Test GET /api/qc/batches/{batch_id}/export.csv endpoint"""
    
    def test_csv_export_returns_text_csv(self, api_client, different_images):
        """GET /api/qc/batches/{batch_id}/export.csv should return text/csv"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Export as CSV
        csv_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.csv")
        assert csv_response.status_code == 200
        assert csv_response.headers.get("content-type") == "text/csv; charset=utf-8"
    
    def test_csv_export_has_correct_header(self, api_client, different_images):
        """CSV should have header row with required columns"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch
        files = [
            ("references", ("ref.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Export as CSV
        csv_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.csv")
        assert csv_response.status_code == 200
        
        csv_content = csv_response.text
        lines = csv_content.strip().split("\n")
        header = lines[0]
        
        # Check required columns
        expected_columns = [
            "report_id", "label", "type", "verdict", "score", "issues",
            "critical", "major", "minor", "reference", "candidate", "created_at"
        ]
        for col in expected_columns:
            assert col in header, f"Missing column: {col}"
    
    def test_csv_export_has_data_rows(self, api_client, different_images):
        """CSV should have N data rows for N reports"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch with 2 pairs
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
            ("candidates", ("cand2.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        total = create_response.json()["total"]
        
        # Export as CSV
        csv_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.csv")
        assert csv_response.status_code == 200
        
        csv_content = csv_response.text
        lines = csv_content.strip().split("\n")
        
        # Should have header + N data rows
        assert len(lines) == total + 1, f"Expected {total + 1} lines (header + {total} data rows), got {len(lines)}"


# ============ Batch PDF Export Tests ============

class TestBatchPDFExport:
    """Test GET /api/qc/batches/{batch_id}/export.pdf endpoint"""
    
    def test_pdf_export_returns_application_pdf(self, api_client, different_images):
        """GET /api/qc/batches/{batch_id}/export.pdf should return application/pdf"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch
        files = [
            ("references", ("ref.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Export as PDF
        pdf_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.pdf")
        assert pdf_response.status_code == 200
        assert pdf_response.headers.get("content-type") == "application/pdf"
    
    def test_pdf_export_starts_with_pdf_magic(self, api_client, different_images):
        """PDF bytes should begin with %PDF"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch
        files = [
            ("references", ("ref.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Export as PDF
        pdf_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.pdf")
        assert pdf_response.status_code == 200
        
        pdf_bytes = pdf_response.content
        assert pdf_bytes.startswith(b"%PDF"), "PDF should start with %PDF magic bytes"
    
    def test_pdf_export_has_content_disposition(self, api_client, different_images):
        """PDF export should have Content-Disposition header"""
        ref_bytes, cand_bytes = different_images
        
        # Create a batch
        files = [
            ("references", ("ref.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        create_response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert create_response.status_code == 200
        batch_id = create_response.json()["id"]
        
        # Export as PDF
        pdf_response = api_client.get(f"{BASE_URL}/api/qc/batches/{batch_id}/export.pdf")
        assert pdf_response.status_code == 200
        
        content_disp = pdf_response.headers.get("content-disposition", "")
        assert "attachment" in content_disp
        assert f"batch_{batch_id}.pdf" in content_disp


# ============ Error Handling Tests ============

class TestBatchErrorHandling:
    """Test error handling for batch endpoint"""
    
    def test_batch_mismatched_counts_returns_400(self, api_client, different_images):
        """POST /api/qc/batch with mismatched references/candidates counts should return 400"""
        ref_bytes, cand_bytes = different_images
        
        # Create mismatched files: 2 references, 1 candidate
        files = [
            ("references", ("ref1.png", io.BytesIO(ref_bytes), "image/png")),
            ("references", ("ref2.png", io.BytesIO(ref_bytes), "image/png")),
            ("candidates", ("cand1.png", io.BytesIO(cand_bytes), "image/png")),
        ]
        data = {"type": "image"}
        
        response = requests.post(f"{BASE_URL}/api/qc/batch", files=files, data=data)
        assert response.status_code == 400
        
        # Should have error detail
        error = response.json()
        assert "detail" in error
        assert "equal" in error["detail"].lower() or "length" in error["detail"].lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
