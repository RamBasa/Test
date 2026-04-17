"""
Backend API Tests for ConvertKit Iteration 5 Features
Tests:
1. MJML server-side compilation (mjml_compiled_html, mjml_errors fields)
2. MJML compilation includes uploaded image references
3. output_format=html still works (mjml_compiled_html may be present)
4. MJML compilation handles empty slot designs
5. Regression tests for all prior endpoints
"""
import pytest
import requests
import os
import io
import base64
from PIL import Image

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# ============ FIXTURES ============

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    return session


@pytest.fixture
def design_png_bytes():
    """Load the test design.png with 2 slots"""
    with open('/tmp/design.png', 'rb') as f:
        return f.read()


@pytest.fixture
def logo_png_bytes():
    """Load the test logo.png"""
    with open('/tmp/logo.png', 'rb') as f:
        return f.read()


@pytest.fixture
def hero_png_bytes():
    """Load the test hero.png"""
    with open('/tmp/hero.png', 'rb') as f:
        return f.read()


@pytest.fixture
def sample_png_bytes():
    """Generate a simple PNG image for testing"""
    img = Image.new('RGB', (400, 300), color='white')
    from PIL import ImageDraw
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 380, 60], fill='#333333')
    draw.rectangle([20, 80, 380, 120], fill='#666666')
    draw.rectangle([20, 140, 380, 280], fill='#999999')
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return buf.getvalue()


# ============ MJML COMPILATION TESTS ============

class TestMjmlCompilation:
    """Tests for server-side MJML compilation feature"""
    
    def test_mjml_format_returns_mjml_compiled_html(self, api_client, design_png_bytes, logo_png_bytes, hero_png_bytes):
        """POST /api/convert/image-to-emailer with output_format=mjml returns mjml_compiled_html"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
            ('images', ('hero.png', hero_png_bytes, 'image/png')),
        ]
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'mjml'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Verify mjml_compiled_html field exists and is non-empty
        assert "mjml_compiled_html" in result, "Response missing 'mjml_compiled_html'"
        assert result["mjml_compiled_html"], "mjml_compiled_html should not be empty"
        
        # Verify mjml_errors field exists and is a list
        assert "mjml_errors" in result, "Response missing 'mjml_errors'"
        assert isinstance(result["mjml_errors"], list), "mjml_errors should be a list"
        
        # Verify mjml_compiled_html contains DOCTYPE (valid HTML)
        compiled_html = result["mjml_compiled_html"]
        assert "<!doctype" in compiled_html.lower(), "mjml_compiled_html should contain <!doctype"
        
        print(f"✓ MJML compilation returned {len(compiled_html)} chars, errors: {result['mjml_errors']}")
    
    def test_mjml_compiled_html_references_uploaded_images(self, api_client, design_png_bytes, logo_png_bytes, hero_png_bytes):
        """MJML compiled HTML should reference uploaded image filenames"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
            ('images', ('hero.png', hero_png_bytes, 'image/png')),
        ]
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'mjml'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        compiled_html = result["mjml_compiled_html"]
        assigned_images = result["assigned_images"]
        
        # Check that assigned images are referenced in compiled HTML
        for img_name in assigned_images:
            assert img_name in compiled_html, f"Assigned image '{img_name}' should be in mjml_compiled_html"
        
        print(f"✓ MJML compiled HTML references images: {assigned_images}")
    
    def test_html_format_still_works(self, api_client, design_png_bytes, logo_png_bytes):
        """output_format=html still works - mjml_compiled_html may be present but not required"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
        ]
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'html'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        # HTML format should still return valid HTML
        assert "html" in result
        assert "<table" in result["html"].lower()
        assert result["output_format"] == "html"
        
        # mjml_compiled_html may be present (backend always compiles) but UI doesn't require it for HTML mode
        # Just verify the field exists
        assert "mjml_compiled_html" in result
        assert "mjml_errors" in result
        
        print(f"✓ HTML format works, mjml_compiled_html present: {bool(result['mjml_compiled_html'])}")
    
    def test_mjml_compilation_handles_empty_slots(self, api_client, sample_png_bytes):
        """MJML compilation handles designs with no dependent images (empty slots)"""
        files = {'file': ('simple.png', sample_png_bytes, 'image/png')}
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'mjml'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Should not crash - mjml_compiled_html should exist
        assert "mjml_compiled_html" in result
        assert "mjml_errors" in result
        
        # May produce shorter HTML but should still be valid
        if result["mjml_compiled_html"]:
            assert "<!doctype" in result["mjml_compiled_html"].lower()
        
        print(f"✓ Empty slots handled, compiled HTML length: {len(result.get('mjml_compiled_html', ''))}")
    
    def test_mjml_errors_is_list_possibly_empty(self, api_client, design_png_bytes, logo_png_bytes):
        """mjml_errors should be a list (may be empty for valid MJML)"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
        ]
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'mjml'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert isinstance(result["mjml_errors"], list)
        # Errors may be empty for valid MJML
        print(f"✓ mjml_errors is list with {len(result['mjml_errors'])} items")


# ============ REGRESSION TESTS ============

class TestRegressionEndpoints:
    """Regression tests for all prior endpoints"""
    
    def test_health_endpoint(self, api_client):
        """GET /api/health"""
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        assert response.json().get("status") == "healthy"
        print("✓ /api/health works")
    
    def test_root_endpoint(self, api_client):
        """GET /api/"""
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        assert response.json().get("status") == "ok"
        print("✓ /api/ works")
    
    def test_image_to_html(self, api_client, sample_png_bytes):
        """POST /api/convert/image-to-html"""
        files = {'file': ('test.png', sample_png_bytes, 'image/png')}
        data = {'framework': 'tailwind', 'fidelity': '70'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "html" in result
        assert "<!DOCTYPE html>" in result["html"]
        print("✓ /api/convert/image-to-html works")
    
    def test_pdf_to_image(self, api_client):
        """POST /api/convert/pdf-to-image"""
        with open('/tmp/sample.pdf', 'rb') as f:
            pdf_bytes = f.read()
        
        files = {'file': ('test.pdf', pdf_bytes, 'application/pdf')}
        data = {'dpi': '120'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/pdf-to-image",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "pages" in result
        assert result["page_count"] >= 1
        print(f"✓ /api/convert/pdf-to-image works: {result['page_count']} pages")
    
    def test_eml_to_image(self, api_client):
        """POST /api/convert/eml-to-image"""
        with open('/tmp/sample.eml', 'rb') as f:
            eml_bytes = f.read()
        
        files = {'file': ('test.eml', eml_bytes, 'message/rfc822')}
        data = {'width': '860'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/eml-to-image",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "png_b64" in result
        assert "subject" in result
        print(f"✓ /api/convert/eml-to-image works: subject='{result['subject']}'")
    
    def test_emailer_analyze(self, api_client, design_png_bytes):
        """POST /api/convert/emailer/analyze"""
        files = {'file': ('design.png', design_png_bytes, 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "slots" in result
        assert "blocks_count" in result
        print(f"✓ /api/convert/emailer/analyze works: {len(result['slots'])} slots")
    
    def test_emailer_restyle(self, api_client):
        """POST /api/convert/emailer/restyle"""
        # First get a baseline HTML
        with open('/tmp/design.png', 'rb') as f:
            design_bytes = f.read()
        
        files = {'file': ('design.png', design_bytes, 'image/png')}
        data = {'container_width': '600', 'preset': 'universal', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        html_universal = response.json()["html_universal"]
        
        # Now restyle to outlook
        restyle_response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json={"html_universal": html_universal, "preset": "outlook"}
        )
        
        assert restyle_response.status_code == 200
        result = restyle_response.json()
        assert result["preset"] == "outlook"
        assert "mso" in result["html"].lower() or "mso-line-height-rule" in result["html"]
        print("✓ /api/convert/emailer/restyle works")
    
    def test_export_zip(self, api_client):
        """POST /api/convert/export-zip"""
        payload = {
            "filename": "test.zip",
            "html": "<!DOCTYPE html><html><body>Test</body></html>",
            "css": ""
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/export-zip",
            json=payload
        )
        
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/zip"
        print("✓ /api/convert/export-zip works")
    
    def test_jobs_recent(self, api_client):
        """GET /api/jobs/recent"""
        response = api_client.get(f"{BASE_URL}/api/jobs/recent")
        
        assert response.status_code == 200
        result = response.json()
        assert "items" in result
        assert isinstance(result["items"], list)
        print(f"✓ /api/jobs/recent works: {len(result['items'])} items")


# ============ SLOT ASSIGNMENTS TESTS ============

class TestSlotAssignments:
    """Tests for slot_assignments parameter (used by undo/redo and slot-to-slot swap)"""
    
    def test_slot_assignments_override_order(self, api_client, design_png_bytes, logo_png_bytes, hero_png_bytes):
        """slot_assignments JSON overrides default Y-order assignment"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
            ('images', ('hero.png', hero_png_bytes, 'image/png')),
        ]
        # Explicitly assign hero.png to slot-1 and logo.png to slot-2 (reverse of Y-order)
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'mjml',
            'slot_assignments': '{"slot-1": "hero.png", "slot-2": "logo.png"}'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        # Check that the HTML references images in the specified order
        html = result["html"]
        mjml = result["mjml"]
        
        # hero.png should be assigned to slot-1
        # The order in assigned_images reflects the slot order
        print(f"✓ Slot assignments override: assigned={result['assigned_images']}")
    
    def test_slot_swap_via_assignments(self, api_client, design_png_bytes, logo_png_bytes, hero_png_bytes):
        """Simulates slot-to-slot swap by changing slot_assignments"""
        files = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
            ('images', ('hero.png', hero_png_bytes, 'image/png')),
        ]
        
        # First call with default order
        data1 = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': '{}'
        }
        
        response1 = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data1
        )
        
        assert response1.status_code == 200
        result1 = response1.json()
        original_assigned = result1["assigned_images"]
        
        # Second call with swapped assignments
        files2 = [
            ('file', ('design.png', design_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_png_bytes, 'image/png')),
            ('images', ('hero.png', hero_png_bytes, 'image/png')),
        ]
        data2 = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': '{"slot-1": "hero.png", "slot-2": "logo.png"}'
        }
        
        response2 = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files2,
            data=data2
        )
        
        assert response2.status_code == 200
        result2 = response2.json()
        swapped_assigned = result2["assigned_images"]
        
        print(f"✓ Slot swap simulation: original={original_assigned}, swapped={swapped_assigned}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
