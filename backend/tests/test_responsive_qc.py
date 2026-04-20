"""
Responsive QC Tests - POST /api/qc/responsive-qc endpoint
Tests the new responsive QC feature that renders HTML/ZIP on 6 device viewports:
- iPhone 13, iPhone 14, iPhone 15 Plus, iPhone 16, Samsung S21, Desktop
- Supports HTML file, ZIP (with assets auto-extracted), or URL
- Light/dark theme (prefers-color-scheme)
- QC rules: horizontal overflow, broken images, text <10px, clipped elements
"""
import io
import os
import tempfile
import zipfile
from pathlib import Path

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
def simple_html():
    """Generate a simple valid HTML file"""
    html = """<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Page</title>
    <style>
        body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
        h1 { color: #333; }
        p { font-size: 16px; }
    </style>
</head>
<body>
    <h1>Hello World</h1>
    <p>This is a test paragraph with normal text size.</p>
</body>
</html>"""
    return html.encode()


@pytest.fixture
def html_with_issues():
    """Generate HTML with QC issues: small text, broken image, overflow, clipped element"""
    html = """<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Page with Issues</title>
    <style>
        body { margin: 0; padding: 10px; font-family: Arial, sans-serif; }
        .small-text { font-size: 8px; }
        .overflow-div { width: 1600px; height: 50px; background: red; }
        .clipped { position: absolute; left: 0; width: 2000px; height: 30px; background: blue; }
    </style>
</head>
<body>
    <h1>Test Page with Issues</h1>
    <p class="small-text">This text is too small at 8px</p>
    <img src="missing.png" alt="Broken image">
    <div class="overflow-div">This div is 1600px wide causing horizontal overflow</div>
    <div class="clipped">This element is clipped beyond viewport</div>
</body>
</html>"""
    return html.encode()


@pytest.fixture
def zip_with_html_and_assets():
    """Generate a ZIP file containing index.html + CSS + image assets"""
    # Create a temporary directory structure
    html_content = """<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ZIP Test Page</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <h1>ZIP Bundle Test</h1>
    <p>This page loads styles from external CSS.</p>
    <img src="test.png" alt="Test image">
</body>
</html>"""
    
    css_content = """
body {
    margin: 0;
    padding: 20px;
    font-family: Arial, sans-serif;
    background-color: #f0f0f0;
}
h1 {
    color: #333;
}
p {
    font-size: 16px;
    color: #666;
}
"""
    
    # Create a minimal 1x1 PNG image
    png_bytes = bytes([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,  # PNG signature
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,  # IHDR chunk
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,  # 1x1 dimensions
        0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,  # 8-bit RGB
        0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41,  # IDAT chunk
        0x54, 0x08, 0xD7, 0x63, 0xF8, 0xFF, 0xFF, 0x3F,  # compressed data
        0x00, 0x05, 0xFE, 0x02, 0xFE, 0xDC, 0xCC, 0x59,
        0xE7, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E,  # IEND chunk
        0x44, 0xAE, 0x42, 0x60, 0x82
    ])
    
    # Create ZIP in memory
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('index.html', html_content)
        zf.writestr('styles.css', css_content)
        zf.writestr('test.png', png_bytes)
    
    return zip_buffer.getvalue()


@pytest.fixture
def dark_mode_html():
    """Generate HTML that responds to prefers-color-scheme"""
    html = """<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dark Mode Test</title>
    <style>
        body {
            margin: 0;
            padding: 20px;
            font-family: Arial, sans-serif;
            background-color: white;
            color: black;
        }
        @media (prefers-color-scheme: dark) {
            body {
                background-color: #1a1a1a;
                color: white;
            }
        }
        h1 { margin-bottom: 10px; }
    </style>
</head>
<body>
    <h1>Dark Mode Test Page</h1>
    <p>This page adapts to light/dark theme preference.</p>
</body>
</html>"""
    return html.encode()


# ============ Basic Responsive QC Tests ============

class TestResponsiveQCBasic:
    """Basic POST /api/qc/responsive-qc endpoint tests"""
    
    def test_responsive_qc_html_file_light_theme(self, api_client, simple_html):
        """POST with HTML file + theme=light + variant=html returns QCReport with 6 devices"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        result = response.json()
        
        # Verify QCReport structure
        assert "id" in result
        assert "passed" in result
        assert "score" in result
        assert "narrative" in result
        assert "issues" in result
        assert "comparison_type" in result
        assert "result_payload" in result
        
        # Verify comparison_type is responsive_html
        assert result["comparison_type"] == "responsive_html"
        
        # Verify result_payload structure
        payload = result["result_payload"]
        assert "total_devices" in payload
        assert payload["total_devices"] == 6
        assert "devices" in payload
        assert len(payload["devices"]) == 6
        assert "theme" in payload
        assert payload["theme"] == "light"
        
        # Verify each device has required fields
        expected_devices = ["iPhone 13", "iPhone 14", "iPhone 15 Plus", "iPhone 16", "Samsung Galaxy S21", "Desktop"]
        device_names = [d["device"] for d in payload["devices"]]
        for expected in expected_devices:
            assert expected in device_names, f"Missing device: {expected}"
        
        for device in payload["devices"]:
            assert "device" in device
            assert "width" in device
            assert "height" in device
            assert "kind" in device
            assert device["kind"] in ["mobile", "desktop"]
            assert "passed" in device
            assert "screenshot_url" in device
            assert "horizontal_overflow_px" in device
            assert "broken_image_count" in device
            assert "small_text_count" in device
            assert "clipped_count" in device
            assert "issues" in device
    
    def test_responsive_qc_variant_emailer(self, api_client, simple_html):
        """POST with variant=emailer returns comparison_type=responsive_emailer"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "emailer"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert result["comparison_type"] == "responsive_emailer"
    
    def test_responsive_qc_url_fallback(self, api_client):
        """POST with url='https://example.com' (no file upload) should work"""
        data = {"url": "https://example.com", "theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", data=data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        result = response.json()
        assert result["comparison_type"] == "responsive_html"
        assert result["result_payload"]["total_devices"] == 6
        assert "example.com" in result["result_payload"]["source_url"]
    
    def test_responsive_qc_no_file_no_url_returns_400(self, api_client):
        """POST with neither file nor url returns 400"""
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", data=data)
        assert response.status_code == 400
        
        result = response.json()
        assert "detail" in result
        assert "file" in result["detail"].lower() or "url" in result["detail"].lower()


# ============ ZIP File Tests ============

class TestResponsiveQCZip:
    """ZIP file handling tests for responsive-qc"""
    
    def test_responsive_qc_zip_extraction(self, api_client, zip_with_html_and_assets):
        """POST with ZIP file extracts and finds index.html"""
        files = {
            "file": ("bundle.zip", io.BytesIO(zip_with_html_and_assets), "application/zip"),
        }
        data = {"theme": "light", "variant": "emailer"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        result = response.json()
        assert result["comparison_type"] == "responsive_emailer"
        assert result["result_payload"]["total_devices"] == 6
        
        # Verify source_url points to extracted file
        assert "file://" in result["result_payload"]["source_url"]
    
    def test_responsive_qc_zip_dark_theme(self, api_client, zip_with_html_and_assets):
        """POST with ZIP + theme=dark renders in dark mode"""
        files = {
            "file": ("bundle.zip", io.BytesIO(zip_with_html_and_assets), "application/zip"),
        }
        data = {"theme": "dark", "variant": "emailer"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert result["result_payload"]["theme"] == "dark"


# ============ QC Rules Tests ============

class TestResponsiveQCRules:
    """QC rules detection tests: overflow, broken images, small text, clipped elements"""
    
    def test_qc_rules_detect_issues(self, api_client, html_with_issues):
        """HTML with issues should report all 4 rule categories"""
        files = {
            "file": ("issues.html", io.BytesIO(html_with_issues), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        payload = result["result_payload"]
        
        # Check that issues were detected across devices
        total_overflow = 0
        total_broken = 0
        total_small_text = 0
        total_clipped = 0
        
        for device in payload["devices"]:
            total_overflow += device.get("horizontal_overflow_px", 0)
            total_broken += device.get("broken_image_count", 0)
            total_small_text += device.get("small_text_count", 0)
            total_clipped += device.get("clipped_count", 0)
        
        # At least some devices should detect issues
        # Note: Desktop may not have overflow if viewport is wide enough
        mobile_devices = [d for d in payload["devices"] if d["kind"] == "mobile"]
        
        # Check mobile devices for overflow (1600px div should overflow on mobile)
        mobile_overflow = sum(d.get("horizontal_overflow_px", 0) for d in mobile_devices)
        assert mobile_overflow > 0, "Expected horizontal overflow on mobile devices"
        
        # Check for broken images (missing.png should be detected)
        assert total_broken > 0, "Expected broken image to be detected"
        
        # Check for small text (8px text should be detected)
        assert total_small_text > 0, "Expected small text (<10px) to be detected"
        
        # Check for clipped elements (2000px wide div should be clipped)
        assert total_clipped > 0, "Expected clipped elements to be detected"
    
    def test_qc_rules_severity_levels(self, api_client, html_with_issues):
        """Issues should have correct severity: critical/major/minor"""
        files = {
            "file": ("issues.html", io.BytesIO(html_with_issues), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        issues = result["issues"]
        
        # Verify issues have severity
        severities = set()
        codes = set()
        for issue in issues:
            assert "severity" in issue
            assert issue["severity"] in ["critical", "major", "minor", "info"]
            severities.add(issue["severity"])
            codes.add(issue["code"])
        
        # Should have multiple severity levels
        assert len(severities) > 0, "Expected issues with severity levels"
        
        # Check for expected issue codes
        expected_codes = ["RESP_HORIZONTAL_OVERFLOW", "RESP_BROKEN_IMAGE", "RESP_SMALL_TEXT", "RESP_CLIPPED_ELEMENT"]
        for code in expected_codes:
            assert code in codes, f"Expected issue code {code} not found"


# ============ Screenshot Tests ============

class TestResponsiveQCScreenshots:
    """Screenshot URL validation tests"""
    
    def test_screenshot_urls_valid(self, api_client, simple_html):
        """Each device screenshot URL should return valid PNG"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        
        for device in result["result_payload"]["devices"]:
            screenshot_url = device.get("screenshot_url")
            assert screenshot_url is not None, f"Missing screenshot_url for {device['device']}"
            assert screenshot_url.startswith("/api/uploads/"), f"Invalid screenshot URL format: {screenshot_url}"
            
            # Fetch the screenshot
            full_url = f"{BASE_URL}{screenshot_url}"
            img_response = requests.get(full_url)
            assert img_response.status_code == 200, f"Failed to fetch screenshot for {device['device']}: {full_url}"
            
            # Verify it's a PNG
            assert img_response.content[:8] == b'\x89PNG\r\n\x1a\n', f"Screenshot for {device['device']} is not a valid PNG"


# ============ Report Persistence Tests ============

class TestResponsiveQCReportPersistence:
    """Report persistence and retrieval tests"""
    
    def test_report_persisted_and_retrievable(self, api_client, simple_html):
        """Responsive QC report should be persisted and retrievable via GET /api/qc/reports/{id}"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        report_id = result["id"]
        
        # Retrieve the report
        get_response = api_client.get(f"{BASE_URL}/api/qc/reports/{report_id}")
        assert get_response.status_code == 200
        
        retrieved = get_response.json()
        assert retrieved["id"] == report_id
        assert retrieved["comparison_type"] in ["responsive_html", "responsive_emailer"]
    
    def test_report_appears_in_list(self, api_client, simple_html):
        """Responsive QC report should appear in GET /api/qc/reports list"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        report_id = result["id"]
        
        # List reports
        list_response = api_client.get(f"{BASE_URL}/api/qc/reports?limit=50")
        assert list_response.status_code == 200
        
        reports = list_response.json()["reports"]
        report_ids = [r["id"] for r in reports]
        assert report_id in report_ids, "Responsive QC report not found in reports list"
        
        # Find our report and verify comparison_type
        our_report = next(r for r in reports if r["id"] == report_id)
        assert our_report["comparison_type"] in ["responsive_html", "responsive_emailer"]


# ============ Legacy Endpoint Tests ============

class TestLegacyResponsiveEndpoint:
    """Legacy GET/POST /api/qc/responsive endpoint tests (URL-iframe preview)"""
    
    def test_legacy_responsive_post_still_works(self, api_client):
        """POST /api/qc/responsive with JSON {url} should still return viewports list"""
        response = api_client.post(
            f"{BASE_URL}/api/qc/responsive",
            json={"url": "https://example.com"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data
        assert data["url"] == "https://example.com"
        assert "viewports" in data
        assert isinstance(data["viewports"], list)
        assert len(data["viewports"]) > 0
        
        # Verify viewport structure
        for vp in data["viewports"]:
            assert "label" in vp
            assert "width" in vp
            assert "height" in vp


# ============ Theme Tests ============

class TestResponsiveQCTheme:
    """Theme (light/dark) tests"""
    
    def test_light_theme(self, api_client, dark_mode_html):
        """POST with theme=light should render in light mode"""
        files = {
            "file": ("dark.html", io.BytesIO(dark_mode_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert result["result_payload"]["theme"] == "light"
    
    def test_dark_theme(self, api_client, dark_mode_html):
        """POST with theme=dark should render in dark mode"""
        files = {
            "file": ("dark.html", io.BytesIO(dark_mode_html), "text/html"),
        }
        data = {"theme": "dark", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        assert result["result_payload"]["theme"] == "dark"


# ============ Device Dimensions Tests ============

class TestResponsiveQCDeviceDimensions:
    """Verify correct device dimensions are used"""
    
    def test_device_dimensions(self, api_client, simple_html):
        """Verify each device has correct width/height"""
        files = {
            "file": ("test.html", io.BytesIO(simple_html), "text/html"),
        }
        data = {"theme": "light", "variant": "html"}
        response = requests.post(f"{BASE_URL}/api/qc/responsive-qc", files=files, data=data)
        assert response.status_code == 200
        
        result = response.json()
        devices = result["result_payload"]["devices"]
        
        # Expected device dimensions
        expected = {
            "iPhone 13": (390, 844),
            "iPhone 14": (390, 844),
            "iPhone 15 Plus": (430, 932),
            "iPhone 16": (393, 852),
            "Samsung Galaxy S21": (360, 800),
            "Desktop": (1440, 900),
        }
        
        for device in devices:
            name = device["device"]
            assert name in expected, f"Unexpected device: {name}"
            exp_w, exp_h = expected[name]
            assert device["width"] == exp_w, f"{name} width mismatch: expected {exp_w}, got {device['width']}"
            assert device["height"] == exp_h, f"{name} height mismatch: expected {exp_h}, got {device['height']}"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
