"""
Backend API Tests for Image→Emailer Iteration 4 Features:
1. POST /api/convert/emailer/restyle - Live preset swap endpoint
2. html_universal field in image-to-emailer response
3. Restyle consistency: restyle(html_universal, preset) == direct convert with preset

Tests:
- Restyle endpoint with all 4 presets (universal, outlook, gmail, yahoo)
- Invalid preset returns 'universal' styled response (not 400)
- Empty html_universal returns 400
- HTML >2MB returns 413
- html_universal field in image-to-emailer response
- Restyle consistency verification
- Regression tests for all existing endpoints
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
    """Design image with detectable slots"""
    with open('/tmp/design.png', 'rb') as f:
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
def sample_html_universal():
    """Sample baseline HTML for restyle tests"""
    return '''<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Email</title>
<style type="text/css">
  body, table, td, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; border-collapse:collapse; }
  img { -ms-interpolation-mode:bicubic; border:0; height:auto; line-height:100%; outline:none; text-decoration:none; }
  body { margin:0 !important; padding:0 !important; width:100% !important; }
  a { color:#002FA7; text-decoration:underline; }
  @media screen and (max-width:620px) {
    .container { width:100% !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#FAFAFA;">
<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#FAFAFA;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" class="container" border="0" cellpadding="0" cellspacing="0" width="600" style="width:600px;max-width:600px;background:#FFFFFF;border:1px solid #E5E5E5;">
    <tr>
      <td style="padding:16px 24px 8px 24px;font-family:Arial,Helvetica,sans-serif;font-size:32px;line-height:1.15;font-weight:800;color:#333333;text-align:left;">Test Heading</td>
    </tr>
    <tr>
      <td align="center" style="padding:8px 0;background:#EEEEEE;"><img src="hero.png" alt="hero" width="560" height="280" style="display:block;width:100%;max-width:560px;height:auto;border:0;outline:none;text-decoration:none;" /></td>
    </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
'''


# ============ RESTYLE ENDPOINT TESTS ============

class TestRestyleEndpoint:
    """POST /api/convert/emailer/restyle tests"""
    
    def test_restyle_universal_passthrough(self, api_client, sample_html_universal):
        """Universal preset passes through unchanged (baseline)"""
        payload = {
            "html_universal": sample_html_universal,
            "preset": "universal"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        result = response.json()
        
        assert "html" in result, "Response missing 'html'"
        assert "preset" in result, "Response missing 'preset'"
        assert result["preset"] == "universal"
        
        # Universal should be unchanged from input
        assert "<style" in result["html"], "Universal should preserve <style>"
        assert "border-collapse:collapse" in result["html"], "Universal should preserve border-collapse:collapse"
        
        print("✓ Restyle universal: passthrough unchanged")
    
    def test_restyle_outlook_adds_mso(self, api_client, sample_html_universal):
        """Outlook preset adds MSO conditionals"""
        payload = {
            "html_universal": sample_html_universal,
            "preset": "outlook"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["preset"] == "outlook"
        assert "<!--[if mso" in result["html"], "Outlook preset should add MSO conditionals"
        assert "mso-line-height-rule:exactly" in result["html"], "Outlook preset should add mso-line-height-rule"
        
        print("✓ Restyle outlook: has MSO conditionals")
    
    def test_restyle_gmail_strips_style(self, api_client, sample_html_universal):
        """Gmail preset strips <style> block"""
        payload = {
            "html_universal": sample_html_universal,
            "preset": "gmail"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["preset"] == "gmail"
        assert "<style" not in result["html"], "Gmail preset should strip <style> block"
        
        print("✓ Restyle gmail: <style> stripped")
    
    def test_restyle_yahoo_border_separate(self, api_client, sample_html_universal):
        """Yahoo preset replaces border-collapse:collapse with separate"""
        payload = {
            "html_universal": sample_html_universal,
            "preset": "yahoo"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["preset"] == "yahoo"
        assert "border-collapse:separate" in result["html"], "Yahoo preset should have border-collapse:separate"
        
        print("✓ Restyle yahoo: has border-collapse:separate")
    
    def test_restyle_invalid_preset_returns_universal(self, api_client, sample_html_universal):
        """Invalid preset returns 'universal' styled response (not 400)"""
        payload = {
            "html_universal": sample_html_universal,
            "preset": "invalid_preset_xyz"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        # Should NOT return 400 - should default to universal
        assert response.status_code == 200, f"Expected 200 (default to universal), got {response.status_code}"
        result = response.json()
        
        assert result["preset"] == "universal", f"Invalid preset should default to universal, got {result['preset']}"
        assert "<style" in result["html"], "Should have <style> (universal behavior)"
        
        print("✓ Invalid preset defaults to universal (not 400)")
    
    def test_restyle_empty_html_returns_400(self, api_client):
        """Empty html_universal returns 400"""
        payload = {
            "html_universal": "",
            "preset": "universal"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 400, f"Expected 400 for empty html_universal, got {response.status_code}"
        print("✓ Empty html_universal returns 400")
    
    def test_restyle_no_table_returns_400(self, api_client):
        """html_universal without <table> returns 400"""
        payload = {
            "html_universal": "<html><body><div>No table here</div></body></html>",
            "preset": "universal"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 400, f"Expected 400 for html without <table>, got {response.status_code}"
        print("✓ HTML without <table> returns 400")
    
    def test_restyle_oversized_html_returns_413(self, api_client):
        """HTML >2MB returns 413"""
        # Create HTML > 2MB
        large_html = '''<!DOCTYPE html>
<html><head><title>Large</title></head>
<body><table>''' + ('x' * (2_100_000)) + '''</table></body></html>'''
        
        payload = {
            "html_universal": large_html,
            "preset": "universal"
        }
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=payload
        )
        
        assert response.status_code == 413, f"Expected 413 for >2MB html, got {response.status_code}"
        print("✓ HTML >2MB returns 413")


# ============ HTML_UNIVERSAL FIELD TESTS ============

class TestHtmlUniversalField:
    """Test html_universal field in image-to-emailer response"""
    
    def test_response_includes_html_universal(self, api_client, simple_png_bytes):
        """image-to-emailer response includes html_universal field"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'outlook', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        assert "html_universal" in result, "Response missing 'html_universal'"
        assert isinstance(result["html_universal"], str)
        assert len(result["html_universal"]) > 0
        
        # html_universal should be the baseline (universal preset)
        assert "<style" in result["html_universal"], "html_universal should have <style> (baseline)"
        assert "border-collapse:collapse" in result["html_universal"], "html_universal should have border-collapse:collapse"
        
        print(f"✓ Response includes html_universal, length={len(result['html_universal'])}")
    
    def test_html_universal_is_baseline(self, api_client, simple_png_bytes):
        """html_universal is the baseline (universal preset) regardless of requested preset"""
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'gmail', 'output_format': 'html'}  # Request gmail preset
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        
        # html should be gmail-styled (no <style>)
        assert "<style" not in result["html"], "html (gmail) should NOT have <style>"
        
        # html_universal should still be baseline (with <style>)
        assert "<style" in result["html_universal"], "html_universal should have <style> (baseline)"
        
        print("✓ html_universal is baseline even when preset=gmail")


# ============ RESTYLE CONSISTENCY TESTS ============

class TestRestyleConsistency:
    """Test that restyle(html_universal, preset) == direct convert with preset"""
    
    def test_restyle_outlook_matches_direct_convert(self, api_client, simple_png_bytes):
        """restyle(html_universal, 'outlook') should produce same HTML as convert with preset=outlook"""
        # First, convert with preset=outlook directly
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'outlook', 'output_format': 'html'}
        
        direct_response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert direct_response.status_code == 200
        direct_result = direct_response.json()
        direct_html = direct_result["html"]
        html_universal = direct_result["html_universal"]
        
        # Now restyle the html_universal with outlook
        restyle_payload = {
            "html_universal": html_universal,
            "preset": "outlook"
        }
        
        restyle_response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=restyle_payload
        )
        
        assert restyle_response.status_code == 200
        restyle_result = restyle_response.json()
        restyled_html = restyle_result["html"]
        
        # Both should have MSO conditionals
        assert "<!--[if mso" in direct_html, "Direct convert outlook should have MSO"
        assert "<!--[if mso" in restyled_html, "Restyled outlook should have MSO"
        
        # Both should have mso-line-height-rule (if text blocks exist)
        if "mso-line-height-rule:exactly" in direct_html:
            assert "mso-line-height-rule:exactly" in restyled_html, "Restyled should match direct for mso-line-height-rule"
        
        print("✓ Restyle outlook matches direct convert characteristics")
    
    def test_restyle_gmail_matches_direct_convert(self, api_client, simple_png_bytes):
        """restyle(html_universal, 'gmail') should produce same HTML as convert with preset=gmail"""
        # First, convert with preset=gmail directly
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'gmail', 'output_format': 'html'}
        
        direct_response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert direct_response.status_code == 200
        direct_result = direct_response.json()
        direct_html = direct_result["html"]
        html_universal = direct_result["html_universal"]
        
        # Now restyle the html_universal with gmail
        restyle_payload = {
            "html_universal": html_universal,
            "preset": "gmail"
        }
        
        restyle_response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=restyle_payload
        )
        
        assert restyle_response.status_code == 200
        restyle_result = restyle_response.json()
        restyled_html = restyle_result["html"]
        
        # Both should NOT have <style>
        assert "<style" not in direct_html, "Direct convert gmail should NOT have <style>"
        assert "<style" not in restyled_html, "Restyled gmail should NOT have <style>"
        
        print("✓ Restyle gmail matches direct convert characteristics")
    
    def test_restyle_yahoo_matches_direct_convert(self, api_client, simple_png_bytes):
        """restyle(html_universal, 'yahoo') should produce same HTML as convert with preset=yahoo"""
        # First, convert with preset=yahoo directly
        files = {'file': ('design.png', simple_png_bytes, 'image/png')}
        data = {'preset': 'yahoo', 'output_format': 'html'}
        
        direct_response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert direct_response.status_code == 200
        direct_result = direct_response.json()
        direct_html = direct_result["html"]
        html_universal = direct_result["html_universal"]
        
        # Now restyle the html_universal with yahoo
        restyle_payload = {
            "html_universal": html_universal,
            "preset": "yahoo"
        }
        
        restyle_response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/restyle",
            json=restyle_payload
        )
        
        assert restyle_response.status_code == 200
        restyle_result = restyle_response.json()
        restyled_html = restyle_result["html"]
        
        # Both should have border-collapse:separate
        assert "border-collapse:separate" in direct_html, "Direct convert yahoo should have border-collapse:separate"
        assert "border-collapse:separate" in restyled_html, "Restyled yahoo should have border-collapse:separate"
        
        print("✓ Restyle yahoo matches direct convert characteristics")


# ============ REGRESSION TESTS ============

class TestRegressionIteration4:
    """Regression tests for all existing endpoints"""
    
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
    
    def test_emailer_analyze_endpoint(self, api_client, design_with_slots_bytes):
        """POST /api/convert/emailer/analyze still works"""
        files = {'file': ('design.png', design_with_slots_bytes, 'image/png')}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/emailer/analyze",
            files=files
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "slots" in result
        print("✓ /api/convert/emailer/analyze works")
    
    def test_image_to_emailer_endpoint(self, api_client, simple_png_bytes, logo_bytes, hero_bytes):
        """POST /api/convert/image-to-emailer still works"""
        files = [
            ('file', ('design.png', simple_png_bytes, 'image/png')),
            ('images', ('logo.png', logo_bytes, 'image/png')),
            ('images', ('hero.png', hero_bytes, 'image/png')),
        ]
        data = {'preset': 'universal', 'output_format': 'html'}
        
        response = api_client.post(
            f"{BASE_URL}/api/convert/image-to-emailer",
            files=files,
            data=data
        )
        
        assert response.status_code == 200
        result = response.json()
        assert "html" in result
        assert "mjml" in result
        assert "html_universal" in result
        print("✓ /api/convert/image-to-emailer works")
    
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
