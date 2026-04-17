"""
Backend API Tests for Briefing Architect
Tests: Auth (register/login/me), Templates, Briefs CRUD, Upload, Export
"""
import os
import pytest
import requests
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = f"test_{int(time.time())}@briefing.app"
TEST_PASSWORD = "testpass123"
TEST_NAME = "Test User"

# Demo credentials from test_credentials.md
DEMO_EMAIL = "demo@briefing.app"
DEMO_PASSWORD = "demo1234"


class TestHealthCheck:
    """Health check endpoint tests"""
    
    def test_api_root(self):
        """Test API root returns ok status"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "briefing-architect"
        print("✓ API health check passed")


class TestAuthRegister:
    """User registration tests"""
    
    def test_register_new_user(self):
        """Test registering a new user returns JWT token and user"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "name": TEST_NAME
        })
        assert response.status_code == 200, f"Register failed: {response.text}"
        data = response.json()
        
        # Verify token exists
        assert "token" in data
        assert isinstance(data["token"], str)
        assert len(data["token"]) > 0
        
        # Verify user object
        assert "user" in data
        assert data["user"]["email"] == TEST_EMAIL.lower()
        assert data["user"]["name"] == TEST_NAME
        assert "id" in data["user"]
        print(f"✓ Register new user passed: {TEST_EMAIL}")
    
    def test_register_duplicate_email(self):
        """Test registering with existing email fails"""
        # First register
        requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"dup_{TEST_EMAIL}",
            "password": TEST_PASSWORD,
            "name": TEST_NAME
        })
        # Try duplicate
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"dup_{TEST_EMAIL}",
            "password": TEST_PASSWORD,
            "name": TEST_NAME
        })
        assert response.status_code == 400
        assert "already registered" in response.json().get("detail", "").lower()
        print("✓ Duplicate email rejection passed")


class TestAuthLogin:
    """User login tests"""
    
    def test_login_demo_user(self):
        """Test login with demo credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        
        assert "token" in data
        assert isinstance(data["token"], str)
        assert "user" in data
        assert data["user"]["email"] == DEMO_EMAIL
        print("✓ Login demo user passed")
    
    def test_login_invalid_credentials(self):
        """Test login with wrong password fails"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        assert "invalid" in response.json().get("detail", "").lower()
        print("✓ Invalid credentials rejection passed")
    
    def test_login_nonexistent_user(self):
        """Test login with non-existent email fails"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@example.com",
            "password": "anypassword"
        })
        assert response.status_code == 401
        print("✓ Non-existent user rejection passed")


class TestAuthMe:
    """Current user endpoint tests"""
    
    @pytest.fixture
    def auth_token(self):
        """Get auth token for demo user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Could not login demo user")
        return response.json()["token"]
    
    def test_get_current_user(self, auth_token):
        """Test GET /api/auth/me returns current user"""
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == DEMO_EMAIL
        assert "id" in data
        assert "password_hash" not in data  # Should not expose password
        print("✓ Get current user passed")
    
    def test_get_me_without_token(self):
        """Test GET /api/auth/me without token fails"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
        print("✓ Unauthorized access rejection passed")


class TestTemplates:
    """Templates endpoint tests"""
    
    @pytest.fixture
    def auth_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Could not login demo user")
        return response.json()["token"]
    
    def test_get_templates(self, auth_token):
        """Test GET /api/templates returns 3 team templates"""
        response = requests.get(
            f"{BASE_URL}/api/templates",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) == 3
        
        teams = [t["team"] for t in data]
        assert "digital" in teams
        assert "print" in teams
        assert "video" in teams
        
        # Verify each template has fields
        for template in data:
            assert "fields" in template
            assert isinstance(template["fields"], list)
            assert len(template["fields"]) > 0
        
        print("✓ Get templates passed - 3 teams with fields")


class TestBriefsUpload:
    """Brief upload and extraction tests"""
    
    @pytest.fixture
    def auth_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Could not login demo user")
        return response.json()["token"]
    
    def test_upload_xlsx_file(self, auth_token):
        """Test POST /api/briefs/upload with test xlsx file"""
        test_file_path = "/tmp/test_media_plan.xlsx"
        
        if not os.path.exists(test_file_path):
            pytest.skip("Test file not found at /tmp/test_media_plan.xlsx")
        
        with open(test_file_path, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {auth_token}"},
                files={"file": ("test_media_plan.xlsx", f, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
                data={"team": "digital", "campaign": "TEST_Campaign_Upload"}
            )
        
        assert response.status_code == 200, f"Upload failed: {response.text}"
        data = response.json()
        
        # Verify brief structure
        assert "id" in data
        assert data["team"] == "digital"
        assert data["campaign"] == "TEST_Campaign_Upload"
        assert "line_items" in data
        assert isinstance(data["line_items"], list)
        
        # Should have extracted line items (5 expected, TOTAL row skipped)
        assert len(data["line_items"]) >= 1, "No line items extracted"
        print(f"✓ Upload xlsx passed - {len(data['line_items'])} line items extracted")
        
        # Verify validation_errors field exists
        assert "validation_errors" in data
        
        # Store brief_id for other tests
        return data["id"]
    
    def test_upload_invalid_team(self, auth_token):
        """Test upload with invalid team fails"""
        test_file_path = "/tmp/test_media_plan.xlsx"
        
        if not os.path.exists(test_file_path):
            pytest.skip("Test file not found")
        
        with open(test_file_path, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {auth_token}"},
                files={"file": ("test.xlsx", f)},
                data={"team": "invalid_team", "campaign": "Test"}
            )
        
        assert response.status_code == 400
        assert "invalid team" in response.json().get("detail", "").lower()
        print("✓ Invalid team rejection passed")


class TestBriefsCRUD:
    """Briefs CRUD operations tests"""
    
    @pytest.fixture
    def auth_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Could not login demo user")
        return response.json()["token"]
    
    @pytest.fixture
    def created_brief(self, auth_token):
        """Create a brief for testing"""
        test_file_path = "/tmp/test_media_plan.xlsx"
        
        if not os.path.exists(test_file_path):
            pytest.skip("Test file not found")
        
        with open(test_file_path, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {auth_token}"},
                files={"file": ("test.xlsx", f)},
                data={"team": "digital", "campaign": f"TEST_CRUD_{int(time.time())}"}
            )
        
        if response.status_code != 200:
            pytest.skip("Could not create test brief")
        
        return response.json()
    
    def test_list_briefs(self, auth_token):
        """Test GET /api/briefs returns user's briefs"""
        response = requests.get(
            f"{BASE_URL}/api/briefs",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ List briefs passed - {len(data)} briefs found")
    
    def test_get_brief_by_id(self, auth_token, created_brief):
        """Test GET /api/briefs/{id} returns brief details"""
        brief_id = created_brief["id"]
        
        response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["id"] == brief_id
        assert "line_items" in data
        assert "campaign" in data
        assert "team" in data
        print(f"✓ Get brief by ID passed")
    
    def test_get_nonexistent_brief(self, auth_token):
        """Test GET /api/briefs/{id} with invalid ID returns 404"""
        response = requests.get(
            f"{BASE_URL}/api/briefs/nonexistent-id-12345",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 404
        print("✓ Non-existent brief 404 passed")
    
    def test_update_brief(self, auth_token, created_brief):
        """Test PATCH /api/briefs/{id} updates brief"""
        brief_id = created_brief["id"]
        
        update_payload = {
            "campaign": "TEST_Updated_Campaign",
            "fx_rate": 1.15,
            "notes": "Test notes"
        }
        
        response = requests.patch(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"},
            json=update_payload
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["campaign"] == "TEST_Updated_Campaign"
        assert data["fx_rate"] == 1.15
        assert data["notes"] == "Test notes"
        
        # Verify persistence with GET
        get_response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert get_response.status_code == 200
        assert get_response.json()["campaign"] == "TEST_Updated_Campaign"
        print("✓ Update brief passed with persistence verification")
    
    def test_update_brief_line_items(self, auth_token, created_brief):
        """Test PATCH /api/briefs/{id} can update line_items"""
        brief_id = created_brief["id"]
        
        new_line_items = [
            {"id": "test-1", "line_id": "LP_001", "platform": "YouTube", "format": "Video"},
            {"id": "test-2", "line_id": "LP_002", "platform": "Meta", "format": "Carousel"}
        ]
        
        response = requests.patch(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"line_items": new_line_items}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert len(data["line_items"]) == 2
        assert data["line_items"][0]["platform"] == "YouTube"
        print("✓ Update line items passed")
    
    def test_update_brief_cost_items(self, auth_token, created_brief):
        """Test PATCH /api/briefs/{id} can update cost_items"""
        brief_id = created_brief["id"]
        
        cost_items = [
            {"id": "cost-1", "item": "Production", "description": "Video production", "qty": 1, "rate_eur": 5000},
            {"id": "cost-2", "item": "Editing", "description": "Post-production", "qty": 2, "rate_eur": 1500}
        ]
        
        response = requests.patch(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"cost_items": cost_items, "fx_rate": 1.10}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert len(data["cost_items"]) == 2
        assert data["fx_rate"] == 1.10
        print("✓ Update cost items passed")
    
    def test_delete_brief(self, auth_token, created_brief):
        """Test DELETE /api/briefs/{id} removes brief"""
        brief_id = created_brief["id"]
        
        response = requests.delete(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        assert response.json()["ok"] == True
        
        # Verify deletion with GET
        get_response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert get_response.status_code == 404
        print("✓ Delete brief passed with verification")


class TestBriefsExport:
    """Brief export tests (Excel and PDF)"""
    
    @pytest.fixture
    def auth_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Could not login demo user")
        return response.json()["token"]
    
    @pytest.fixture
    def brief_with_data(self, auth_token):
        """Create a brief with line items for export testing"""
        test_file_path = "/tmp/test_media_plan.xlsx"
        
        if not os.path.exists(test_file_path):
            pytest.skip("Test file not found")
        
        with open(test_file_path, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {auth_token}"},
                files={"file": ("test.xlsx", f)},
                data={"team": "digital", "campaign": f"TEST_Export_{int(time.time())}"}
            )
        
        if response.status_code != 200:
            pytest.skip("Could not create test brief")
        
        return response.json()
    
    def test_export_excel(self, auth_token, brief_with_data):
        """Test GET /api/briefs/{id}/export/excel returns xlsx file"""
        brief_id = brief_with_data["id"]
        
        response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}/export/excel",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        
        # Verify content type
        content_type = response.headers.get("content-type", "")
        assert "spreadsheetml" in content_type or "application/vnd" in content_type
        
        # Verify content disposition
        content_disp = response.headers.get("content-disposition", "")
        assert "attachment" in content_disp
        assert ".xlsx" in content_disp
        
        # Verify content is not empty
        assert len(response.content) > 0
        print(f"✓ Export Excel passed - {len(response.content)} bytes")
    
    def test_export_pdf(self, auth_token, brief_with_data):
        """Test GET /api/briefs/{id}/export/pdf returns PDF file"""
        brief_id = brief_with_data["id"]
        
        response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}/export/pdf",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        
        # Verify content type
        content_type = response.headers.get("content-type", "")
        assert "pdf" in content_type.lower()
        
        # Verify content disposition
        content_disp = response.headers.get("content-disposition", "")
        assert "attachment" in content_disp
        assert ".pdf" in content_disp
        
        # Verify content is not empty and starts with PDF magic bytes
        assert len(response.content) > 0
        assert response.content[:4] == b'%PDF'
        print(f"✓ Export PDF passed - {len(response.content)} bytes")
    
    def test_export_nonexistent_brief(self, auth_token):
        """Test export of non-existent brief returns 404"""
        response = requests.get(
            f"{BASE_URL}/api/briefs/nonexistent-id/export/excel",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 404
        print("✓ Export non-existent brief 404 passed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
