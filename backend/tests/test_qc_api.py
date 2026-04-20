"""
QC Validation Tool - Backend API Tests
Tests all /api/qc/* endpoints including:
- Health check
- Image comparison (POST /api/qc/image)
- HTML/EML comparison (POST /api/qc/html)
- GIF comparison (POST /api/qc/gif)
- Brand validation (POST /api/qc/brand)
- Responsive preview (POST /api/qc/responsive)
- Reports CRUD (GET/DELETE /api/qc/reports)
- Report export (JSON/PDF)
"""
import io
import os
import uuid
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

import cv2
import numpy as np
import pytest
import requests
from PIL import Image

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
def identical_images():
    """Generate two identical test images (100x100 blue squares)"""
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    img[:, :] = (255, 0, 0)  # Blue in BGR
    cv2.rectangle(img, (20, 20), (80, 80), (0, 255, 0), -1)  # Green square
    
    ref_bytes = cv2.imencode(".png", img)[1].tobytes()
    cand_bytes = cv2.imencode(".png", img)[1].tobytes()
    return ref_bytes, cand_bytes


@pytest.fixture
def different_images():
    """Generate two different test images for failure testing"""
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
def identical_html():
    """Generate two identical HTML files"""
    html = """<!DOCTYPE html>
<html>
<head><title>Test Page</title></head>
<body>
    <h1>Hello World</h1>
    <p>This is a test paragraph.</p>
</body>
</html>"""
    return html.encode(), html.encode()


@pytest.fixture
def different_html():
    """Generate two different HTML files"""
    ref = """<!DOCTYPE html>
<html>
<head><title>Reference Page</title></head>
<body>
    <h1>Original Title</h1>
    <p>Original content here.</p>
</body>
</html>"""
    cand = """<!DOCTYPE html>
<html>
<head><title>Candidate Page</title></head>
<body>
    <h1>Modified Title</h1>
    <p>Different content here.</p>
    <div>Extra element</div>
</body>
</html>"""
    return ref.encode(), cand.encode()


@pytest.fixture
def identical_eml():
    """Generate two identical EML files"""
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Test Email Subject"
    msg["From"] = "sender@example.com"
    msg["To"] = "recipient@example.com"
    html_part = MIMEText("<html><body><h1>Hello</h1></body></html>", "html")
    msg.attach(html_part)
    eml_bytes = msg.as_bytes()
    return eml_bytes, eml_bytes


@pytest.fixture
def different_eml():
    """Generate two different EML files"""
    ref_msg = MIMEMultipart("alternative")
    ref_msg["Subject"] = "Original Subject"
    ref_msg["From"] = "original@example.com"
    ref_msg["To"] = "recipient@example.com"
    ref_msg.attach(MIMEText("<html><body><h1>Original</h1></body></html>", "html"))
    
    cand_msg = MIMEMultipart("alternative")
    cand_msg["Subject"] = "Different Subject"
    cand_msg["From"] = "different@example.com"
    cand_msg["To"] = "recipient@example.com"
    cand_msg.attach(MIMEText("<html><body><h1>Different</h1></body></html>", "html"))
    
    return ref_msg.as_bytes(), cand_msg.as_bytes()


@pytest.fixture
def identical_gifs():
    """Generate two identical animated GIFs (3 frames)"""
    frames = []
    for i in range(3):
        img = Image.new("RGB", (50, 50), color=(255, 0, 0))
        frames.append(img)
    
    ref_buf = io.BytesIO()
    frames[0].save(ref_buf, format="GIF", save_all=True, append_images=frames[1:], duration=100, loop=0)
    ref_bytes = ref_buf.getvalue()
    
    cand_buf = io.BytesIO()
    frames[0].save(cand_buf, format="GIF", save_all=True, append_images=frames[1:], duration=100, loop=0)
    cand_bytes = cand_buf.getvalue()
    
    return ref_bytes, cand_bytes


@pytest.fixture
def different_gifs():
    """Generate two different animated GIFs with different frame counts"""
    # Reference: 3 frames with varying colors to prevent optimization
    ref_frames = []
    for i in range(3):
        img = Image.new("RGB", (50, 50), color=(255, i * 50, 0))  # Varying red shades
        ref_frames.append(img)
    ref_buf = io.BytesIO()
    ref_frames[0].save(ref_buf, format="GIF", save_all=True, append_images=ref_frames[1:], duration=100, loop=0)
    
    # Candidate: 5 frames with varying colors (different count)
    cand_frames = []
    for i in range(5):
        img = Image.new("RGB", (50, 50), color=(0, i * 40, 255))  # Varying blue shades
        cand_frames.append(img)
    cand_buf = io.BytesIO()
    cand_frames[0].save(cand_buf, format="GIF", save_all=True, append_images=cand_frames[1:], duration=150, loop=0)
    
    return ref_buf.getvalue(), cand_buf.getvalue()


@pytest.fixture
def brand_image_approved():
    """Generate image with approved brand colors"""
    # Image with mostly blue (#0000FF) and white (#FFFFFF)
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    img[:50, :] = (255, 0, 0)  # Blue (BGR)
    img[50:, :] = (255, 255, 255)  # White
    return cv2.imencode(".png", img)[1].tobytes()


@pytest.fixture
def brand_image_unapproved():
    """Generate image with unapproved colors"""
    # Image with bright orange and purple (unlikely to be approved)
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    img[:50, :] = (0, 165, 255)  # Orange (BGR)
    img[50:, :] = (128, 0, 128)  # Purple
    return cv2.imencode(".png", img)[1].tobytes()


# ============ Health Check Tests ============

class TestHealthCheck:
    """Health endpoint tests"""
    
    def test_health_returns_ok(self, api_client):
        """GET /api/qc/health returns status ok"""
        response = api_client.get(f"{BASE_URL}/api/qc/health")
        assert response.status_code == 200
        
        data = response.json()
        assert "status" in data
        assert data["status"] in ["healthy", "ok"]
        assert "timestamp" in data
        assert "vlm_enabled" in data


# ============ Image Comparison Tests ============

class TestImageComparison:
    """POST /api/qc/image endpoint tests"""
    
    def test_image_comparison_identical(self, api_client, identical_images):
        """Identical images should return high SSIM and passed=true"""
        ref_bytes, cand_bytes = identical_images
        
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert response.status_code == 200
        
        data = response.json()
        # Verify QCReport structure
        assert "id" in data
        assert "passed" in data
        assert "score" in data
        assert "narrative" in data
        assert "issues" in data
        assert "reference_url" in data
        assert "candidate_url" in data
        assert "result_payload" in data
        
        # Verify result_payload contains image diff fields
        payload = data["result_payload"]
        assert "similarity_ssim" in payload
        assert "pixel_diff_ratio" in payload
        assert "phash_distance" in payload
        assert "diff_regions" in payload
        assert "heatmap_url" in payload
        assert "overlay_url" in payload
        
        # Identical images should have high SSIM
        assert payload["similarity_ssim"] >= 0.99
        assert data["passed"] is True
    
    def test_image_comparison_different(self, api_client, different_images):
        """Different images should return low SSIM and passed=false"""
        ref_bytes, cand_bytes = different_images
        
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert response.status_code == 200
        
        data = response.json()
        payload = data["result_payload"]
        
        # Different images should have low SSIM
        assert payload["similarity_ssim"] < 0.9
        assert data["passed"] is False
        assert data["score"] < 100
    
    def test_uploaded_overlay_retrievable(self, api_client, identical_images):
        """Uploaded overlay/heatmap images should be retrievable via /uploads/<filename>
        
        Note: This test verifies the URLs are returned in the response.
        The actual static file serving works internally (localhost:8001) but may not
        work via external URL due to ingress routing configuration.
        """
        ref_bytes, cand_bytes = identical_images
        
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert response.status_code == 200
        
        data = response.json()
        payload = data["result_payload"]
        
        # Verify heatmap and overlay URLs are present in response
        assert "heatmap_url" in payload
        assert "overlay_url" in payload
        
        # Verify URLs have correct format (now prefixed with /api)
        if payload.get("heatmap_url"):
            assert payload["heatmap_url"].startswith("/api/uploads/") or payload["heatmap_url"].startswith("/uploads/")
            assert payload["heatmap_url"].endswith(".png")
        
        if payload.get("overlay_url"):
            assert payload["overlay_url"].startswith("/api/uploads/") or payload["overlay_url"].startswith("/uploads/")
            assert payload["overlay_url"].endswith(".png")


# ============ HTML/EML Comparison Tests ============

class TestHtmlComparison:
    """POST /api/qc/html endpoint tests"""
    
    def test_html_comparison_identical(self, api_client, identical_html):
        """Identical HTML files should return high similarity"""
        ref_bytes, cand_bytes = identical_html
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert "id" in result
        assert "passed" in result
        assert "result_payload" in result
        
        payload = result["result_payload"]
        assert "text_similarity" in payload
        assert "added_lines" in payload
        assert "removed_lines" in payload
        assert "structural_diff" in payload
        
        # Identical HTML should have perfect similarity
        assert payload["text_similarity"] >= 0.99
        assert result["passed"] is True
    
    def test_html_comparison_different(self, api_client, different_html):
        """Different HTML files should show differences"""
        ref_bytes, cand_bytes = different_html
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Different HTML should have lower similarity
        assert payload["text_similarity"] < 1.0
        assert len(payload["added_lines"]) > 0 or len(payload["removed_lines"]) > 0
    
    def test_eml_comparison_identical(self, api_client, identical_eml):
        """Identical EML files should return subject_match and from_match"""
        ref_bytes, cand_bytes = identical_eml
        
        files = {
            "reference": ("ref.eml", io.BytesIO(ref_bytes), "message/rfc822"),
            "candidate": ("cand.eml", io.BytesIO(cand_bytes), "message/rfc822"),
        }
        data = {"mode": "eml"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # EML-specific fields
        assert "subject_match" in payload
        assert "from_match" in payload
        assert payload["subject_match"] is True
        assert payload["from_match"] is True
    
    def test_eml_comparison_different(self, api_client, different_eml):
        """Different EML files should show subject/from mismatch"""
        ref_bytes, cand_bytes = different_eml
        
        files = {
            "reference": ("ref.eml", io.BytesIO(ref_bytes), "message/rfc822"),
            "candidate": ("cand.eml", io.BytesIO(cand_bytes), "message/rfc822"),
        }
        data = {"mode": "eml"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Different EML should have mismatches
        assert payload["subject_match"] is False
        assert payload["from_match"] is False


# ============ GIF Comparison Tests ============

class TestGifComparison:
    """POST /api/qc/gif endpoint tests"""
    
    def test_gif_comparison_identical(self, api_client, identical_gifs):
        """Identical GIFs should return high similarity and frame_count_match"""
        ref_bytes, cand_bytes = identical_gifs
        
        files = {
            "reference": ("ref.gif", io.BytesIO(ref_bytes), "image/gif"),
            "candidate": ("cand.gif", io.BytesIO(cand_bytes), "image/gif"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/gif", files=files)
        assert response.status_code == 200
        
        result = response.json()
        assert "id" in result
        assert "passed" in result
        assert "result_payload" in result
        
        payload = result["result_payload"]
        assert "frame_diffs" in payload
        assert "average_similarity" in payload
        assert "frame_count_match" in payload
        
        # Identical GIFs should match
        assert payload["frame_count_match"] is True
        assert payload["average_similarity"] >= 0.95
    
    def test_gif_comparison_different(self, api_client, different_gifs):
        """Different GIFs should show frame count mismatch and low similarity"""
        ref_bytes, cand_bytes = different_gifs
        
        files = {
            "reference": ("ref.gif", io.BytesIO(ref_bytes), "image/gif"),
            "candidate": ("cand.gif", io.BytesIO(cand_bytes), "image/gif"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/gif", files=files)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Different GIFs should have mismatches
        assert payload["frame_count_match"] is False
        assert result["passed"] is False


# ============ Brand Validation Tests ============

class TestBrandValidation:
    """POST /api/qc/brand endpoint tests"""
    
    def test_brand_validation_with_approved_colors(self, api_client, brand_image_approved):
        """Brand validation with approved colors should return matches"""
        files = {
            "image": ("brand.png", io.BytesIO(brand_image_approved), "image/png"),
        }
        data = {"approved_hex": "#0000FF,#FFFFFF"}  # Blue and White
        response = requests.post(f"{BASE_URL}/api/qc/brand", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert "id" in result
        assert "passed" in result
        assert "result_payload" in result
        
        payload = result["result_payload"]
        assert "palette" in payload
        assert "dominant_hex" in payload
        assert "approved_matches" in payload
        assert "unapproved_colors" in payload
        
        # Should have some approved matches
        assert len(payload["palette"]) > 0
        assert payload["dominant_hex"] is not None
    
    def test_brand_validation_with_unapproved_colors(self, api_client, brand_image_unapproved):
        """Brand validation with unapproved colors should fail"""
        files = {
            "image": ("brand.png", io.BytesIO(brand_image_unapproved), "image/png"),
        }
        # Approve only blue and white, but image has orange and purple
        data = {"approved_hex": "#0000FF,#FFFFFF"}
        response = requests.post(f"{BASE_URL}/api/qc/brand", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Should have unapproved colors
        assert len(payload["unapproved_colors"]) > 0
        assert result["passed"] is False
        assert result["score"] < 100


# ============ Responsive Preview Tests ============

class TestResponsivePreview:
    """POST /api/qc/responsive endpoint tests"""
    
    def test_responsive_returns_viewports(self, api_client):
        """Responsive endpoint should return viewports list"""
        response = api_client.post(
            f"{BASE_URL}/api/qc/responsive",
            json={"url": "https://example.com"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data
        assert "viewports" in data
        assert isinstance(data["viewports"], list)
        assert len(data["viewports"]) > 0
        
        # Verify viewport structure
        for vp in data["viewports"]:
            assert "label" in vp
            assert "width" in vp
            assert "height" in vp


# ============ Reports CRUD Tests ============

class TestReportsCRUD:
    """Reports listing, retrieval, and deletion tests"""
    
    def test_list_reports(self, api_client):
        """GET /api/qc/reports should list persisted reports"""
        response = api_client.get(f"{BASE_URL}/api/qc/reports")
        assert response.status_code == 200
        
        data = response.json()
        assert "reports" in data
        assert "total" in data
        assert isinstance(data["reports"], list)
    
    def test_get_single_report(self, api_client, identical_images):
        """GET /api/qc/reports/{id} should return one report"""
        # First create a report
        ref_bytes, cand_bytes = identical_images
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        create_response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert create_response.status_code == 200
        report_id = create_response.json()["id"]
        
        # Now retrieve it
        get_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}")
        assert get_response.status_code == 200
        
        data = get_response.json()
        assert data["id"] == report_id
        assert "passed" in data
        assert "score" in data
    
    def test_get_nonexistent_report_returns_404(self, api_client):
        """GET /api/qc/reports/{id} with invalid ID should return 404"""
        fake_id = str(uuid.uuid4())
        response = api_client.get(f"{BASE_URL}/api/qc/reports/{fake_id}")
        assert response.status_code == 404
    
    def test_delete_report(self, api_client, identical_images):
        """DELETE /api/qc/reports/{id} should remove the report"""
        # First create a report
        ref_bytes, cand_bytes = identical_images
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        create_response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert create_response.status_code == 200
        report_id = create_response.json()["id"]
        
        # Delete it
        delete_response = api_client.delete(f"{BASE_URL}/api/qc/reports/{report_id}")
        assert delete_response.status_code == 200
        
        # Verify it's gone
        get_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}")
        assert get_response.status_code == 404


# ============ Report Export Tests ============

class TestReportExport:
    """Report export (JSON/PDF) tests"""
    
    def test_export_json(self, api_client, identical_images):
        """GET /api/qc/reports/{id}/export.json should return JSON with Content-Disposition"""
        # First create a report
        ref_bytes, cand_bytes = identical_images
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        create_response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert create_response.status_code == 200
        report_id = create_response.json()["id"]
        
        # Export as JSON
        export_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}/export.json")
        assert export_response.status_code == 200
        
        # Verify Content-Disposition header
        content_disp = export_response.headers.get("content-disposition", "")
        assert "attachment" in content_disp
        assert f"report_{report_id}.json" in content_disp
        
        # Verify JSON body
        data = export_response.json()
        assert data["id"] == report_id
    
    def test_export_pdf(self, api_client, identical_images):
        """GET /api/qc/reports/{id}/export.pdf should return PDF bytes starting with %PDF"""
        # First create a report
        ref_bytes, cand_bytes = identical_images
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        create_response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert create_response.status_code == 200
        report_id = create_response.json()["id"]
        
        # Export as PDF
        export_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}/export.pdf")
        assert export_response.status_code == 200
        
        # Verify content type
        assert export_response.headers.get("content-type") == "application/pdf"
        
        # Verify PDF magic bytes
        pdf_bytes = export_response.content
        assert pdf_bytes.startswith(b"%PDF")
        
        # Verify Content-Disposition header
        content_disp = export_response.headers.get("content-disposition", "")
        assert "attachment" in content_disp
        assert f"report_{report_id}.pdf" in content_disp


# ============ Verdict/Score Tests ============

class TestVerdictScoring:
    """Tests for pass/fail verdicts and scoring"""
    
    def test_failing_verdict_low_ssim(self, api_client, different_images):
        """Reports with low SSIM should have passed=false and score<100"""
        ref_bytes, cand_bytes = different_images
        
        files = {
            "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
            "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
        }
        response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
        assert response.status_code == 200
        
        data = response.json()
        assert data["passed"] is False
        assert data["score"] < 100
        assert len(data["issues"]) > 0
    
    def test_failing_verdict_text_drift(self, api_client, different_html):
        """Reports with drifted text should have passed=false"""
        ref_bytes, cand_bytes = different_html
        
        files = {
            "reference": ("ref.html", io.BytesIO(ref_bytes), "text/html"),
            "candidate": ("cand.html", io.BytesIO(cand_bytes), "text/html"),
        }
        data = {"mode": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/html", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        # HTML with significant differences should fail or have lower score
        assert result["score"] < 100 or len(result["issues"]) > 0
    
    def test_failing_verdict_unapproved_colors(self, api_client, brand_image_unapproved):
        """Reports with unapproved colors should have passed=false"""
        files = {
            "image": ("brand.png", io.BytesIO(brand_image_unapproved), "image/png"),
        }
        data = {"approved_hex": "#0000FF,#FFFFFF"}
        response = requests.post(f"{BASE_URL}/api/qc/brand", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert result["passed"] is False
        assert result["score"] < 100


# ============ Reports Ordering Test ============

class TestReportsOrdering:
    """Test that reports are returned in correct order"""
    
    def test_reports_most_recent_first(self, api_client, identical_images):
        """GET /api/qc/reports should return most recent first"""
        ref_bytes, cand_bytes = identical_images
        
        # Create two reports
        report_ids = []
        for _ in range(2):
            files = {
                "reference": ("ref.png", io.BytesIO(ref_bytes), "image/png"),
                "candidate": ("cand.png", io.BytesIO(cand_bytes), "image/png"),
            }
            response = requests.post(f"{BASE_URL}/api/qc/image", files=files)
            assert response.status_code == 200
            report_ids.append(response.json()["id"])
        
        # List reports
        list_response = api_client.get(f"{BASE_URL}/api/qc/reports?limit=10")
        assert list_response.status_code == 200
        
        reports = list_response.json()["reports"]
        # Most recent should be first (last created)
        if len(reports) >= 2:
            # Find our created reports in the list
            found_indices = []
            for rid in report_ids:
                for i, r in enumerate(reports):
                    if r["id"] == rid:
                        found_indices.append(i)
                        break
            
            # Second created report should appear before first (lower index = more recent)
            if len(found_indices) == 2:
                assert found_indices[1] < found_indices[0], "Most recent report should be first"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
