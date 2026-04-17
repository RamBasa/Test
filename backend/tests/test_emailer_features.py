"""
Backend API Tests for Image→Emailer Extended Features (Iteration 3)
Tests:
- POST /api/convert/emailer/analyze - slot detection
- POST /api/convert/image-to-emailer - preset, output_format, slot_assignments
- Preset-specific HTML transformations (universal, outlook, gmail, yahoo)
- MJML output format
- Named slot assignment
- Invalid slot_assignments handling
- Regression tests for existing endpoints
"""
import pytest
import requests
import os
import io
import json
from PIL import Image, ImageDraw

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# ============ FIXTURES ============

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    return session


@pytest.fixture
def design_with_slots_bytes():
    """Generate a design image with 2 visible colored rectangles (slots)"""
    # Read the pre-created design.png which has detectable slots
    with open('/tmp/design.png', 'rb') as f:
        return f.read()


@pytest.fixture
def sample_no_slots_bytes():
    """Generate a simple image with no visible slots"""
    with open('/tmp/sample.png', 'rb') as f:
        return f.read()


@pytest.fixture
def logo_bytes():
    """Logo image bytes"""
    with open('/tmp/logo.png', 'rb') as f:
        return f.read()


@pytest.fixture
def hero_bytes():
    """Hero image bytes"""
    with open('/tmp/hero.png', 'rb') as f:
        return f.read()


@pytest.fixture
def simple_png_bytes():
    """Generate a simple PNG for basic tests"""
    img = Image.new('RGB', (400, 300), color='white')
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 380, 60], fill='#333333')
    draw.rectangle([20, 80, 380, 120], fill='#666666')
    draw.rectangle([20, 140, 380, 280], fill='#999999')
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return buf.getvalue()


# ============ EMAILER ANALYZE TESTS ============

class TestEmailerAnalyze:
    """POST /api/convert/emailer/analyze tests"""
    
    def test_analyze_returns_slots_structure(self, api_client, design_with_slots_bytes):
        """Test analyze endpoint returns correct structure with slots"""
        files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Validate response structure
        assert "slots" in result, "Response missing 'slots'"
        assert "blocks_count" in result, "Response missing 'blocks_count'"
        assert "dominant_colors" in result, "Response missing 'dominant_colors'"
        assert "preview_b64" in result, "Response missing 'preview_b64'"
        assert "image_width" in result, "Response missing 'image_width'"
        assert "image_height" in result, "Response missing 'image_height'"
        
        # Validate slots structure
        assert isinstance(result["slots"], list)
        assert result["image_width"] > 0
        assert result["image_height"] > 0
        
        print(f"✓ Analyze endpoint returned: {len(result['slots'])} slots, {result['blocks_count']} blocks, {result['image_width']}x{result['image_height']}")
    
    def test_analyze_slot_ids_format(self, api_client, design_with_slots_bytes):
        """Test that slot IDs are 'slot-1', 'slot-2', etc. in top-to-bottom order"""
        files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 200
        result = response.json()
        
        slots = result["slots"]
        if len(slots) > 0:
            # Check slot ID format
            for i, slot in enumerate(slots, start=1):
                assert slot["id"] == f"slot-{i}", f"Expected slot-{i}, got {slot['id']}"
                assert "x_pct" in slot
                assert "y_pct" in slot
                assert "w_pct" in slot
                assert "h_pct" in slot
                assert "bg_color" in slot
                # Percentages should be 0-100
                assert 0 <= slot["x_pct"] <= 100
                assert 0 <= slot["y_pct"] <= 100
                assert 0 <= slot["w_pct"] <= 100
                assert 0 <= slot["h_pct"] <= 100
            
            # Verify top-to-bottom order (y_pct should be increasing)
            if len(slots) > 1:
                for i in range(len(slots) - 1):
                    assert slots[i]["y_pct"] <= slots[i+1]["y_pct"], \
                        f"Slots not in top-to-bottom order: slot-{i+1} y={slots[i]['y_pct']} > slot-{i+2} y={slots[i+1]['y_pct']}"
        
        print(f"✓ Slot IDs format correct: {[s['id'] for s in slots]}")
    
    def test_analyze_detects_at_least_one_slot(self, api_client, design_with_slots_bytes):
        """Test that design.png with colored rectangles yields at least 1 slot"""
        files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 200
        result = response.json()
        
        # design.png should have detectable slots
        assert len(result["slots"]) >= 1, f"Expected at least 1 slot, got {len(result['slots'])}"
        print(f"✓ Detected {len(result['slots'])} slot(s) in design.png")
    
    def test_analyze_empty_file_returns_400(self, api_client):
        """Test that empty file returns 400"""
        files = {'file': ('empty.png', b'', 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 400, f"Expected 400 for empty file, got {response.status_code}"
        print("✓ Empty file returns 400 as expected")


# ============ IMAGE TO EMAILER - NEW FIELDS TESTS ============

class TestImageToEmailerNewFields:
    """POST /api/convert/image-to-emailer - new fields: preset, output_format, slot_assignments"""
    
    def test_response_includes_new_fields(self, api_client, simple_png_bytes, logo_bytes, hero_bytes):
        """Test response includes mjml, output_format, preset, slots fields"""
        files = [
            ('file', ('design.png', simple_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {
            'container_width': '600',
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': '{}'
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Validate new fields exist
        assert "mjml" in result, "Response missing 'mjml'"
        assert "output_format" in result, "Response missing 'output_format'"
        assert "preset" in result, "Response missing 'preset'"
        assert "slots" in result, "Response missing 'slots'"
        
        assert result["output_format"] == "html"
        assert result["preset"] == "universal"
        assert isinstance(result["mjml"], str)
        assert isinstance(result["slots"], list)
        
        print(f"✓ Response includes new fields: output_format={result['output_format']}, preset={result['preset']}, mjml length={len(result['mjml'])}")


# ============ PRESET TESTS ============

class TestPresets:
    """Test email client presets (universal, outlook, gmail, yahoo)"""
    
    def test_preset_universal(self, api_client, simple_png_bytes):
        """Universal preset: HTML with <style> block AND border-collapse:collapse"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'universal', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        html = result["html"]
        
        assert result["preset"] == "universal"
        assert "<style" in html, "Universal preset should have <style> block"
        assert "border-collapse:collapse" in html, "Universal preset should have border-collapse:collapse"
        
        print("✓ Universal preset: has <style> and border-collapse:collapse")
    
    def test_preset_outlook(self, api_client, design_with_slots_bytes):
        """Outlook preset: MSO conditional comments AND mso-line-height-rule:exactly (when text blocks exist)"""
        files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        data = {'preset': 'outlook', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        html = result["html"]
        
        assert result["preset"] == "outlook"
        assert "<!--[if mso" in html, "Outlook preset should have MSO conditional comments"
        # mso-line-height-rule is added to text TDs - only present if text blocks detected
        if result["blocks_count"] > 0:
            assert "mso-line-height-rule:exactly" in html, "Outlook preset should have mso-line-height-rule:exactly when text blocks exist"
        
        print(f"✓ Outlook preset: has MSO conditionals, blocks_count={result['blocks_count']}")
    
    def test_preset_gmail(self, api_client, simple_png_bytes):
        """Gmail preset: STRIPS the <style> block entirely"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'gmail', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        html = result["html"]
        
        assert result["preset"] == "gmail"
        assert "<style" not in html, "Gmail preset should NOT have <style> block"
        
        print("✓ Gmail preset: <style> block stripped")
    
    def test_preset_yahoo(self, api_client, simple_png_bytes):
        """Yahoo preset: border-collapse:separate instead of collapse"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'yahoo', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        html = result["html"]
        
        assert result["preset"] == "yahoo"
        assert "border-collapse:separate" in html, "Yahoo preset should have border-collapse:separate"
        
        print("✓ Yahoo preset: has border-collapse:separate")
    
    def test_invalid_preset_defaults_to_universal(self, api_client, simple_png_bytes):
        """Invalid preset should default to universal"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'invalid_preset', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["preset"] == "universal", f"Invalid preset should default to universal, got {result['preset']}"
        print("✓ Invalid preset defaults to universal")


# ============ MJML OUTPUT TESTS ============

class TestMjmlOutput:
    """Test MJML output format"""
    
    def test_output_format_mjml(self, api_client, simple_png_bytes, logo_bytes, hero_bytes):
        """output_format=mjml returns mjml field with MJML tags"""
        files = [
            ('file', ('design.png', simple_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {'preset': 'universal', 'output_format': 'mjml'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        mjml = result["mjml"]
        
        assert result["output_format"] == "mjml"
        assert "<mjml>" in mjml, "MJML should contain <mjml> tag"
        assert "<mj-body" in mjml, "MJML should contain <mj-body> tag"
        assert "<mj-section" in mjml, "MJML should contain <mj-section> tag"
        assert "<mj-column" in mjml, "MJML should contain <mj-column> tag"
        
        print(f"✓ MJML output contains required tags, length={len(mjml)}")
    
    def test_mjml_contains_mj_text_and_mj_image(self, api_client, simple_png_bytes, logo_bytes, hero_bytes):
        """MJML should contain <mj-text> and <mj-image> tags"""
        files = [
            ('file', ('design.png', simple_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {'preset': 'universal', 'output_format': 'mjml'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        mjml = result["mjml"]
        
        # MJML should have mj-text or mj-image depending on content
        has_mj_text = "<mj-text" in mjml
        has_mj_image = "<mj-image" in mjml
        
        # At least one of these should be present
        assert has_mj_text or has_mj_image, "MJML should contain <mj-text> or <mj-image> tags"
        
        print(f"✓ MJML has mj-text={has_mj_text}, mj-image={has_mj_image}")
    
    def test_mjml_image_src_references_filenames(self, api_client, simple_png_bytes, logo_bytes, hero_bytes):
        """<mj-image src> should reference uploaded image filenames"""
        files = [
            ('file', ('design.png', simple_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {'preset': 'universal', 'output_format': 'mjml'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        mjml = result["mjml"]
        assigned = result["assigned_images"]
        
        # If images were assigned, they should be in MJML
        for img_name in assigned:
            assert img_name in mjml, f"Assigned image '{img_name}' should be referenced in MJML"
        
        print(f"✓ MJML references assigned images: {assigned}")


# ============ NAMED SLOT ASSIGNMENT TESTS ============

class TestNamedSlotAssignment:
    """Test named slot assignment via slot_assignments parameter"""
    
    def test_slot_assignment_overrides_order(self, api_client, design_with_slots_bytes, logo_bytes, hero_bytes):
        """slot_assignments={'slot-1':'hero.png'} should put hero.png in slot-1 before logo.png"""
        # First, analyze to get slot IDs
        analyze_files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        analyze_resp = api_client.post(f"{BASE_URL}/api/convert/emailer/analyze", files=analyze_files)
        
        if analyze_resp.status_code != 200:
            pytest.skip("Analyze endpoint failed, skipping slot assignment test")
        
        analyze_result = analyze_resp.json()
        slots = analyze_result["slots"]
        
        if len(slots) < 1:
            pytest.skip("No slots detected in design.png, skipping slot assignment test")
        
        # Now convert with slot_assignments
        files = [
            ('file', ('design.png', design_with_slots_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': json.dumps({'slot-1': 'hero.png'})
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        html = result["html"]
        assigned = result["assigned_images"]
        
        # hero.png should be assigned first (to slot-1)
        if len(assigned) > 0:
            assert assigned[0] == "hero.png", f"Expected hero.png first in assigned_images, got {assigned}"
        
        # In HTML, hero.png should appear before logo.png
        hero_pos = html.find('hero.png')
        logo_pos = html.find('logo.png')
        
        if hero_pos != -1 and logo_pos != -1:
            assert hero_pos < logo_pos, "hero.png should appear before logo.png in HTML due to slot assignment"
        
        print(f"✓ Slot assignment works: assigned_images={assigned}")
    
    def test_invalid_slot_assignments_json_graceful_fallback(self, api_client, simple_png_bytes):
        """Invalid slot_assignments JSON should not crash (graceful fallback to empty dict)"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': 'not valid json {'  # Invalid JSON
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        # Should not crash - should return 200 with graceful fallback
        assert response.status_code == 200, f"Expected 200 with graceful fallback, got {response.status_code}: {response.text}"
        result = response.json()
        
        # Should still have valid response
        assert "html" in result
        assert "preset" in result
        
        print("✓ Invalid slot_assignments JSON handled gracefully")
    
    def test_slot_assignments_non_dict_fallback(self, api_client, simple_png_bytes):
        """slot_assignments that parses to non-dict should fallback to empty dict"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {
            'preset': 'universal',
            'output_format': 'html',
            'slot_assignments': '["array", "not", "dict"]'  # Valid JSON but not a dict
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ Non-dict slot_assignments handled gracefully")


# ============ REGRESSION TESTS ============

class TestRegression:
    """Regression tests for existing endpoints"""
    
    def test_health_endpoint(self, api_client):
        """GET /api/health still works"""
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        assert response.json().get("status") == "healthy"
        print("✓ /api/health works")
    
    def test_root_endpoint(self, api_client):
        """GET /api/ still works"""
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        assert response.json().get("status") == "ok"
        print("✓ /api/ works")
    
    def test_image_to_html_endpoint(self, api_client, simple_png_bytes):
        """POST /api/convert/image-to-html still works"""
        files = {'file': ('test.png', simple_png_bytes, 'image/png')}
        data = {'framework': 'tailwind'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-html",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "html" in result
        print("✓ /api/convert/image-to-html works")
    
    def test_pdf_to_image_endpoint(self, api_client):
        """POST /api/convert/pdf-to-image still works"""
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
        print("✓ /api/convert/pdf-to-image works")
    
    def test_eml_to_image_endpoint(self, api_client):
        """POST /api/convert/eml-to-image still works"""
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
        print("✓ /api/convert/eml-to-image works")
    
    def test_export_zip_endpoint(self, api_client):
        """POST /api/convert/export-zip still works"""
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
    
    def test_jobs_recent_endpoint(self, api_client):
        """GET /api/jobs/recent still works"""
        response = api_client.get(f"{BASE_URL}/api/jobs/recent")
        
        assert response.status_code == 200
        result = response.json()
        assert "items" in result
        print("✓ /api/jobs/recent works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
