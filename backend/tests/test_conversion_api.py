"""
Backend API Tests for ConvertKit Conversion Tool
Tests all conversion endpoints: image-to-html, pdf-to-image, eml-to-image, export-zip
"""
import pytest
import requests
import os
import io
import base64
import zipfile
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from email.message import EmailMessage

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# ============ FIXTURES ============

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    return session


@pytest.fixture
def sample_png_bytes():
    """Generate a simple PNG image with text-like regions for OCR testing"""
    img = Image.new('RGB', (400, 300), color='white')
    # Draw some colored rectangles to simulate text blocks
    from PIL import ImageDraw
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 380, 60], fill='#333333')  # Header-like
    draw.rectangle([20, 80, 380, 120], fill='#666666')  # Subheader
    draw.rectangle([20, 140, 380, 280], fill='#999999')  # Body
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return buf.getvalue()


@pytest.fixture
def sample_pdf_bytes():
    """Generate a simple multi-page PDF"""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    # Page 1
    c.drawString(100, 700, "Page 1 - Test PDF Document")
    c.drawString(100, 680, "This is a test PDF for conversion.")
    c.showPage()
    # Page 2
    c.drawString(100, 700, "Page 2 - Second Page")
    c.drawString(100, 680, "More content here.")
    c.showPage()
    c.save()
    return buf.getvalue()


@pytest.fixture
def sample_eml_bytes():
    """Generate a valid .eml file"""
    msg = EmailMessage()
    msg['Subject'] = 'Test Email Subject'
    msg['From'] = 'sender@example.com'
    msg['To'] = 'recipient@example.com'
    msg['Date'] = 'Mon, 01 Jan 2024 12:00:00 +0000'
    msg.set_content('This is the plain text body of the test email.')
    return msg.as_bytes()


@pytest.fixture
def sample_eml_html_bytes():
    """Generate an EML with HTML body"""
    msg = EmailMessage()
    msg['Subject'] = 'HTML Email Test'
    msg['From'] = 'html-sender@example.com'
    msg['To'] = 'html-recipient@example.com'
    msg['Date'] = 'Tue, 02 Jan 2024 14:30:00 +0000'
    msg.add_alternative("""
    <html>
    <body>
        <h1>Welcome!</h1>
        <p>This is an <strong>HTML</strong> email body.</p>
    </body>
    </html>
    """, subtype='html')
    return msg.as_bytes()


# ============ HEALTH CHECK TESTS ============

class TestHealthEndpoints:
    """Health and root endpoint tests"""
    
    def test_health_returns_healthy(self, api_client):
        """GET /api/health returns status:healthy"""
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data.get("status") == "healthy"
        print(f"✓ Health check passed: {data}")
    
    def test_root_returns_ok(self, api_client):
        """GET /api/ returns service info"""
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data.get("status") == "ok"
        assert "service" in data
        print(f"✓ Root endpoint passed: {data}")


# ============ IMAGE TO HTML TESTS ============

class TestImageToHtml:
    """POST /api/convert/image-to-html tests"""
    
    def test_image_to_html_tailwind(self, api_client, sample_png_bytes):
        """Test image-to-html with tailwind framework"""
        files = {'file': ('test.png', sample_png_bytes, 'image/png')}
        data = {'framework': 'tailwind', 'fidelity': '70'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Validate response structure
        assert "id" in result, "Response missing 'id'"
        assert "html" in result, "Response missing 'html'"
        assert "css" in result, "Response missing 'css'"
        assert "components" in result, "Response missing 'components'"
        assert "dominant_colors" in result, "Response missing 'dominant_colors'"
        assert "blocks_count" in result, "Response missing 'blocks_count'"
        assert "preview_b64" in result, "Response missing 'preview_b64'"
        assert "framework" in result, "Response missing 'framework'"
        
        # Validate HTML contains DOCTYPE
        assert "<!DOCTYPE html>" in result["html"], "HTML should contain DOCTYPE"
        assert result["framework"] == "tailwind"
        assert isinstance(result["components"], list)
        assert isinstance(result["dominant_colors"], list)
        assert isinstance(result["blocks_count"], int)
        
        # Validate preview_b64 is valid base64
        try:
            decoded = base64.b64decode(result["preview_b64"])
            assert len(decoded) > 0
        except Exception as e:
            pytest.fail(f"preview_b64 is not valid base64: {e}")
        
        print(f"✓ Image-to-HTML (tailwind) passed: {result['blocks_count']} blocks, {len(result['components'])} components")
    
    def test_image_to_html_vanilla(self, api_client, sample_png_bytes):
        """Test image-to-html with vanilla CSS framework"""
        files = {'file': ('test.png', sample_png_bytes, 'image/png')}
        data = {'framework': 'vanilla', 'fidelity': '70'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert "<!DOCTYPE html>" in result["html"]
        assert result["framework"] == "vanilla"
        # Vanilla should have CSS content
        assert "css" in result
        
        print(f"✓ Image-to-HTML (vanilla) passed: framework={result['framework']}")
    
    def test_image_to_html_empty_file(self, api_client):
        """Test that empty file returns 400"""
        files = {'file': ('empty.png', b'', 'image/png')}
        data = {'framework': 'tailwind'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 400, f"Expected 400 for empty file, got {response.status_code}"
        print("✓ Empty file returns 400 as expected")


# ============ PDF TO IMAGE TESTS ============

class TestPdfToImage:
    """POST /api/convert/pdf-to-image tests"""
    
    def test_pdf_to_image_basic(self, api_client, sample_pdf_bytes):
        """Test PDF to image conversion with default DPI"""
        files = {'file': ('test.pdf', sample_pdf_bytes, 'application/pdf')}
        data = {'dpi': '120'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/pdf-to-image",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Validate response structure
        assert "id" in result
        assert "page_count" in result
        assert "pages" in result
        
        # Validate page count
        assert result["page_count"] >= 1, "Should have at least 1 page"
        assert result["page_count"] == 2, "Test PDF has 2 pages"
        assert len(result["pages"]) == result["page_count"]
        
        # Validate each page structure
        for page in result["pages"]:
            assert "index" in page
            assert "width" in page
            assert "height" in page
            assert "png_b64" in page
            assert isinstance(page["width"], int)
            assert isinstance(page["height"], int)
            assert page["width"] > 0
            assert page["height"] > 0
            
            # Validate png_b64 is valid base64
            try:
                decoded = base64.b64decode(page["png_b64"])
                assert len(decoded) > 0
            except Exception as e:
                pytest.fail(f"Page {page['index']} png_b64 is not valid base64: {e}")
        
        print(f"✓ PDF-to-Image passed: {result['page_count']} pages rendered")
    
    def test_pdf_to_image_custom_dpi(self, api_client, sample_pdf_bytes):
        """Test PDF to image with custom DPI=120"""
        files = {'file': ('test.pdf', sample_pdf_bytes, 'application/pdf')}
        data = {'dpi': '120'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/pdf-to-image",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result["page_count"] >= 1
        print(f"✓ PDF-to-Image (DPI=120) passed: {result['page_count']} pages")
    
    def test_pdf_to_image_empty_file(self, api_client):
        """Test that empty PDF returns 400"""
        files = {'file': ('empty.pdf', b'', 'application/pdf')}
        data = {'dpi': '120'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/pdf-to-image",
            files=files,
            data=data
        )
        
        assert response.status_code == 400, f"Expected 400 for empty file, got {response.status_code}"
        print("✓ Empty PDF returns 400 as expected")


# ============ EML TO IMAGE TESTS ============

class TestEmlToImage:
    """POST /api/convert/eml-to-image tests"""
    
    def test_eml_to_image_plain_text(self, api_client, sample_eml_bytes):
        """Test EML to image with plain text email"""
        files = {'file': ('test.eml', sample_eml_bytes, 'message/rfc822')}
        data = {'width': '860'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/eml-to-image",
            files=files,
            data=data,
            timeout=60  # EML conversion uses Playwright, may take longer
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Validate response structure
        assert "id" in result
        assert "subject" in result
        assert "sender" in result
        assert "recipient" in result
        assert "date" in result
        assert "png_b64" in result
        assert "width" in result
        assert "height" in result
        assert "attachments" in result
        
        # Validate content
        assert result["subject"] == "Test Email Subject"
        assert "sender@example.com" in result["sender"]
        assert "recipient@example.com" in result["recipient"]
        assert isinstance(result["attachments"], list)
        assert result["width"] > 0
        assert result["height"] > 0
        
        # Validate png_b64 is valid base64
        try:
            decoded = base64.b64decode(result["png_b64"])
            assert len(decoded) > 0
        except Exception as e:
            pytest.fail(f"png_b64 is not valid base64: {e}")
        
        print(f"✓ EML-to-Image (plain text) passed: subject='{result['subject']}', {result['width']}x{result['height']}")
    
    def test_eml_to_image_html_body(self, api_client, sample_eml_html_bytes):
        """Test EML to image with HTML email body"""
        files = {'file': ('html_test.eml', sample_eml_html_bytes, 'message/rfc822')}
        data = {'width': '860'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/eml-to-image",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        assert result["subject"] == "HTML Email Test"
        assert "html-sender@example.com" in result["sender"]
        assert result["width"] > 0
        assert result["height"] > 0
        
        print(f"✓ EML-to-Image (HTML body) passed: subject='{result['subject']}'")
    
    def test_eml_to_image_empty_file(self, api_client):
        """Test that empty EML returns 400"""
        files = {'file': ('empty.eml', b'', 'message/rfc822')}
        data = {'width': '860'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/eml-to-image",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 400, f"Expected 400 for empty file, got {response.status_code}"
        print("✓ Empty EML returns 400 as expected")


# ============ EXPORT ZIP TESTS ============

class TestExportZip:
    """POST /api/convert/export-zip tests"""
    
    def test_export_zip_html_only(self, api_client):
        """Test export-zip with HTML only (no CSS)"""
        payload = {
            "filename": "test-export.zip",
            "html": "<!DOCTYPE html><html><body><h1>Test</h1></body></html>",
            "css": ""
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/export-zip",
            json=payload
        )
        
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/zip"
        
        # Validate ZIP content
        zip_bytes = io.BytesIO(response.content)
        with zipfile.ZipFile(zip_bytes, 'r') as zf:
            names = zf.namelist()
            assert "index.html" in names, "ZIP should contain index.html"
            assert "README.txt" in names, "ZIP should contain README.txt"
            
            # Verify HTML content
            html_content = zf.read("index.html").decode("utf-8")
            assert "<!DOCTYPE html>" in html_content
        
        print("✓ Export-ZIP (HTML only) passed")
    
    def test_export_zip_with_css(self, api_client):
        """Test export-zip with HTML and CSS"""
        payload = {
            "filename": "styled-export.zip",
            "html": "<!DOCTYPE html><html><head><link rel='stylesheet' href='styles.css'></head><body><h1>Styled</h1></body></html>",
            "css": "body { background: #fff; } h1 { color: #333; }"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/export-zip",
            json=payload
        )
        
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/zip"
        
        # Validate ZIP content
        zip_bytes = io.BytesIO(response.content)
        with zipfile.ZipFile(zip_bytes, 'r') as zf:
            names = zf.namelist()
            assert "index.html" in names
            assert "styles.css" in names, "ZIP should contain styles.css when CSS provided"
            
            # Verify CSS content
            css_content = zf.read("styles.css").decode("utf-8")
            assert "background" in css_content
        
        print("✓ Export-ZIP (with CSS) passed")


# ============ RECENT JOBS TESTS ============

class TestRecentJobs:
    """GET /api/jobs/recent tests"""
    
    def test_recent_jobs_returns_items(self, api_client):
        """Test that recent jobs endpoint returns items array"""
        response = api_client.get(f"{BASE_URL}/api/jobs/recent")
        
        assert response.status_code == 200
        result = response.json()
        
        assert "items" in result, "Response should have 'items' key"
        assert isinstance(result["items"], list)
        
        print(f"✓ Recent jobs passed: {len(result['items'])} items returned")
    
    def test_recent_jobs_with_limit(self, api_client):
        """Test recent jobs with custom limit"""
        response = api_client.get(f"{BASE_URL}/api/jobs/recent?limit=5")
        
        assert response.status_code == 200
        result = response.json()
        
        assert "items" in result
        assert len(result["items"]) <= 5
        
        print(f"✓ Recent jobs (limit=5) passed: {len(result['items'])} items")


# ============ ERROR HANDLING TESTS ============

class TestErrorHandling:
    """Error handling tests"""
    
    def test_oversized_image_returns_413(self, api_client):
        """Test that oversized image returns 413"""
        # Create a large fake file (>12MB)
        large_data = b'x' * (13 * 1024 * 1024)  # 13MB
        files = {'file': ('large.png', large_data, 'image/png')}
        data = {'framework': 'tailwind'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 413, f"Expected 413 for oversized file, got {response.status_code}"
        print("✓ Oversized image returns 413 as expected")
    
    def test_oversized_pdf_returns_413(self, api_client):
        """Test that oversized PDF returns 413"""
        # Create a large fake file (>25MB)
        large_data = b'x' * (26 * 1024 * 1024)  # 26MB
        files = {'file': ('large.pdf', large_data, 'application/pdf')}
        data = {'dpi': '120'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/pdf-to-image",
            files=files,
            data=data
        )
        
        assert response.status_code == 413, f"Expected 413 for oversized file, got {response.status_code}"
        print("✓ Oversized PDF returns 413 as expected")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
