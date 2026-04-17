"""
Backend API Tests for Briefing Architect - P1 + P2 Features
Tests: Multi-team upload, Excel preview, Sheet routing, Field mapping, 
       Re-extract, FX rates, Templates CRUD, Brief sharing
"""
import os
import pytest
import requests
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
DEMO_EMAIL = "demo@briefing.app"
DEMO_PASSWORD = "demo1234"
COLLAB_EMAIL = "collaborator@briefing.app"
COLLAB_PASSWORD = "collab1234"


@pytest.fixture(scope="module")
def demo_token():
    """Get auth token for demo user"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": DEMO_EMAIL,
        "password": DEMO_PASSWORD
    })
    if response.status_code != 200:
        pytest.skip("Could not login demo user")
    return response.json()["token"]


@pytest.fixture(scope="module")
def collab_token():
    """Get auth token for collaborator user"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": COLLAB_EMAIL,
        "password": COLLAB_PASSWORD
    })
    if response.status_code != 200:
        pytest.skip("Could not login collaborator user")
    return response.json()["token"]


class TestFXRates:
    """FX rate endpoint tests - GET /api/fx/eur-usd"""
    
    def test_get_eur_usd_rate(self):
        """Test GET /api/fx/eur-usd returns live rate from open.er-api.com"""
        response = requests.get(f"{BASE_URL}/api/fx/eur-usd")
        assert response.status_code == 200, f"FX rate failed: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert data["base"] == "EUR"
        assert data["target"] == "USD"
        assert "rate" in data
        assert isinstance(data["rate"], float)
        assert data["rate"] > 0  # Rate should be positive
        assert "fetched_at" in data
        assert data["source"] == "open.er-api.com"
        
        print(f"✓ FX rate: 1 EUR = {data['rate']} USD (from {data['source']})")


class TestExcelPreview:
    """Excel preview endpoint tests - POST /api/briefs/preview"""
    
    def test_preview_multi_sheet_xlsx(self, demo_token):
        """Test POST /api/briefs/preview with multi-sheet xlsx returns sheet info"""
        test_file = "/tmp/multi_sheet.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Multi-sheet test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/preview",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("multi_sheet.xlsx", f)}
            )
        
        assert response.status_code == 200, f"Preview failed: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert data["type"] == "excel"
        assert "sheets" in data
        assert len(data["sheets"]) == 3  # Digital Q4, Print Q4, Video Q4
        
        # Verify each sheet has required fields
        for sheet in data["sheets"]:
            assert "name" in sheet
            assert "headers" in sheet
            assert "row_count" in sheet
            assert isinstance(sheet["headers"], list)
            assert len(sheet["headers"]) > 0
        
        sheet_names = [s["name"] for s in data["sheets"]]
        assert "Digital Q4" in sheet_names
        assert "Print Q4" in sheet_names
        assert "Video Q4" in sheet_names
        
        print(f"✓ Preview returned {len(data['sheets'])} sheets: {sheet_names}")
    
    def test_preview_single_sheet_xlsx(self, demo_token):
        """Test POST /api/briefs/preview with single-sheet xlsx"""
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Single-sheet test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/preview",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert data["type"] == "excel"
        assert len(data["sheets"]) >= 1
        print(f"✓ Single-sheet preview: {data['sheets'][0]['name']}")


class TestMultiTeamUpload:
    """Multi-team upload tests - POST /api/briefs/upload with teams param"""
    
    def test_upload_multi_team_returns_bundle(self, demo_token):
        """Test POST /api/briefs/upload with teams='digital,print,video' returns bundle"""
        test_file = "/tmp/multi_sheet.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Multi-sheet test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("multi_sheet.xlsx", f)},
                data={
                    "teams": "digital,print,video",
                    "campaign": f"TEST_MultiTeam_{int(time.time())}"
                }
            )
        
        assert response.status_code == 200, f"Multi-team upload failed: {response.text}"
        data = response.json()
        
        # Verify bundle structure
        assert "bundle_id" in data
        assert data["bundle_id"] is not None
        assert "briefs" in data
        assert isinstance(data["briefs"], list)
        assert len(data["briefs"]) == 3
        
        # Verify each brief has correct team
        teams = [b["team"] for b in data["briefs"]]
        assert "digital" in teams
        assert "print" in teams
        assert "video" in teams
        
        print(f"✓ Multi-team upload: bundle_id={data['bundle_id'][:8]}..., {len(data['briefs'])} briefs")
        return data
    
    def test_upload_with_sheet_selection(self, demo_token):
        """Test POST /api/briefs/upload with sheet_selection JSON routes sheets to teams"""
        test_file = "/tmp/multi_sheet.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Multi-sheet test file not found")
        
        sheet_selection = {
            "digital": ["Digital Q4"],
            "print": ["Print Q4"],
            "video": ["Video Q4"]
        }
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("multi_sheet.xlsx", f)},
                data={
                    "teams": "digital,print,video",
                    "campaign": f"TEST_SheetSelection_{int(time.time())}",
                    "sheet_selection": str(sheet_selection).replace("'", '"')
                }
            )
        
        assert response.status_code == 200, f"Sheet selection upload failed: {response.text}"
        data = response.json()
        
        # Verify sheet_selection is saved on briefs
        for brief in data["briefs"]:
            assert "sheet_selection" in brief
        
        print(f"✓ Sheet selection upload: {len(data['briefs'])} briefs with routing")
    
    def test_upload_with_field_mapping(self, demo_token):
        """Test POST /api/briefs/upload with field_mapping JSON saves mapping"""
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Test file not found")
        
        field_mapping = {
            "Line": "line_id",
            "Platform": "platform",
            "Format": "format"
        }
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)},
                data={
                    "team": "digital",
                    "campaign": f"TEST_FieldMapping_{int(time.time())}",
                    "field_mapping": str(field_mapping).replace("'", '"')
                }
            )
        
        assert response.status_code == 200, f"Field mapping upload failed: {response.text}"
        data = response.json()
        
        # Verify field_mapping is saved
        assert "field_mapping" in data
        assert data["field_mapping"] is not None
        
        print(f"✓ Field mapping upload: mapping saved on brief")
        return data["id"]
    
    def test_single_team_upload_backward_compat(self, demo_token):
        """Test single-team upload (team=digital) still works and returns brief directly"""
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)},
                data={
                    "team": "digital",
                    "campaign": f"TEST_SingleTeam_{int(time.time())}"
                }
            )
        
        assert response.status_code == 200, f"Single-team upload failed: {response.text}"
        data = response.json()
        
        # Should return brief directly, not a bundle
        assert "id" in data
        assert "team" in data
        assert data["team"] == "digital"
        assert "bundle_id" not in data or data.get("bundle_id") is None
        
        print(f"✓ Single-team upload backward compat: brief returned directly")


class TestReExtract:
    """Re-extract endpoint tests - POST /api/briefs/{id}/reextract"""
    
    @pytest.fixture
    def brief_with_source(self, demo_token):
        """Create a brief with stored source for re-extraction"""
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)},
                data={
                    "team": "digital",
                    "campaign": f"TEST_ReExtract_{int(time.time())}"
                }
            )
        
        if response.status_code != 200:
            pytest.skip("Could not create brief for re-extract test")
        
        return response.json()
    
    def test_reextract_same_team(self, demo_token, brief_with_source):
        """Test POST /api/briefs/{id}/reextract re-parses stored source"""
        brief_id = brief_with_source["id"]
        original_count = len(brief_with_source.get("line_items", []))
        
        response = requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/reextract",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={}
        )
        
        assert response.status_code == 200, f"Re-extract failed: {response.text}"
        data = response.json()
        
        # Verify re-extraction returned updated brief
        assert data["id"] == brief_id
        assert "line_items" in data
        assert "updated_at" in data
        
        print(f"✓ Re-extract: {len(data['line_items'])} line items (was {original_count})")
    
    def test_reextract_change_team(self, demo_token, brief_with_source):
        """Test POST /api/briefs/{id}/reextract with different team"""
        brief_id = brief_with_source["id"]
        
        response = requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/reextract",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"team": "video"}
        )
        
        assert response.status_code == 200, f"Re-extract with team change failed: {response.text}"
        data = response.json()
        
        # Verify team was changed
        assert data["team"] == "video"
        
        print(f"✓ Re-extract with team change: now {data['team']}")
    
    def test_reextract_owner_only(self, collab_token, demo_token):
        """Test POST /api/briefs/{id}/reextract is owner-only"""
        # First create a brief as demo user
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)},
                data={"team": "digital", "campaign": f"TEST_ReExtractOwner_{int(time.time())}"}
            )
        
        if response.status_code != 200:
            pytest.skip("Could not create brief")
        
        brief_id = response.json()["id"]
        
        # Try to re-extract as collaborator (not owner)
        response = requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/reextract",
            headers={"Authorization": f"Bearer {collab_token}"},
            json={}
        )
        
        # Should fail - not owner
        assert response.status_code == 404, "Re-extract should fail for non-owner"
        print("✓ Re-extract owner-only: non-owner gets 404")


class TestTemplatesCRUD:
    """Templates CRUD tests - GET/PUT/DELETE /api/templates"""
    
    def test_get_templates_returns_3_teams(self, demo_token):
        """Test GET /api/templates returns per-team fields with is_custom flag"""
        response = requests.get(
            f"{BASE_URL}/api/templates",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) == 3
        
        for template in data:
            assert "team" in template
            assert "fields" in template
            assert "is_custom" in template
            assert isinstance(template["fields"], list)
            assert "line_id" in template["fields"]  # line_id always first
        
        teams = [t["team"] for t in data]
        assert set(teams) == {"digital", "print", "video"}
        
        print(f"✓ GET templates: 3 teams with is_custom flag")
    
    def test_put_template_creates_custom(self, demo_token):
        """Test PUT /api/templates/{team} creates/updates user override"""
        custom_fields = ["campaign", "platform", "format", "custom_test_field"]
        
        response = requests.put(
            f"{BASE_URL}/api/templates/digital",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"fields": custom_fields}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response
        assert data["team"] == "digital"
        assert data["is_custom"] == True
        assert "line_id" in data["fields"]  # line_id always first
        assert "custom_test_field" in data["fields"]
        
        # Verify persistence
        get_response = requests.get(
            f"{BASE_URL}/api/templates",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        digital = next(t for t in get_response.json() if t["team"] == "digital")
        assert digital["is_custom"] == True
        
        print(f"✓ PUT template: custom template created with line_id first")
    
    def test_delete_template_resets_to_default(self, demo_token):
        """Test DELETE /api/templates/{team} removes user override"""
        # First ensure there's a custom template
        requests.put(
            f"{BASE_URL}/api/templates/digital",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"fields": ["campaign", "platform"]}
        )
        
        # Delete it
        response = requests.delete(
            f"{BASE_URL}/api/templates/digital",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["reset"] == True
        
        # Verify it's no longer custom
        get_response = requests.get(
            f"{BASE_URL}/api/templates",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        digital = next(t for t in get_response.json() if t["team"] == "digital")
        assert digital["is_custom"] == False
        
        print(f"✓ DELETE template: reset to default")
    
    def test_put_template_invalid_team(self, demo_token):
        """Test PUT /api/templates/{team} with invalid team returns 400"""
        response = requests.put(
            f"{BASE_URL}/api/templates/invalid_team",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"fields": ["campaign"]}
        )
        
        assert response.status_code == 400
        assert "invalid team" in response.json().get("detail", "").lower()
        print("✓ PUT template invalid team: 400 returned")


class TestBriefSharing:
    """Brief sharing tests - POST/DELETE /api/briefs/{id}/share"""
    
    @pytest.fixture
    def owned_brief(self, demo_token):
        """Create a brief owned by demo user"""
        test_file = "/tmp/test_media_plan.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Test file not found")
        
        with open(test_file, "rb") as f:
            response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("test_media_plan.xlsx", f)},
                data={"team": "digital", "campaign": f"TEST_Share_{int(time.time())}"}
            )
        
        if response.status_code != 200:
            pytest.skip("Could not create brief for sharing test")
        
        return response.json()
    
    def test_share_brief_view_access(self, demo_token, owned_brief):
        """Test POST /api/briefs/{id}/share adds to shared_with array"""
        brief_id = owned_brief["id"]
        
        response = requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "shared_with" in data
        assert len(data["shared_with"]) >= 1
        
        shared = next((s for s in data["shared_with"] if s["email"] == COLLAB_EMAIL), None)
        assert shared is not None
        assert shared["access"] == "view"
        
        print(f"✓ Share brief: {COLLAB_EMAIL} added with view access")
        return brief_id
    
    def test_shared_user_can_view(self, demo_token, collab_token, owned_brief):
        """Test GET /api/briefs returns shared briefs with is_owner=false"""
        brief_id = owned_brief["id"]
        
        # Share with collaborator
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        # Get briefs as collaborator
        response = requests.get(
            f"{BASE_URL}/api/briefs",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        
        assert response.status_code == 200
        briefs = response.json()
        
        shared_brief = next((b for b in briefs if b["id"] == brief_id), None)
        assert shared_brief is not None, "Shared brief not in collaborator's list"
        assert shared_brief["is_owner"] == False
        
        print(f"✓ Shared user can view: is_owner=false")
    
    def test_shared_user_get_brief_includes_shared_with(self, demo_token, collab_token, owned_brief):
        """Test GET /api/briefs/{id} grants access to shared users, includes shared_with"""
        brief_id = owned_brief["id"]
        
        # Share with collaborator
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        # Get brief as collaborator
        response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["id"] == brief_id
        assert data["is_owner"] == False
        assert "shared_with" in data
        
        print(f"✓ GET brief as shared user: includes shared_with and is_owner")
    
    def test_view_only_cannot_patch(self, demo_token, collab_token, owned_brief):
        """Test PATCH /api/briefs/{id}: view-only returns 403"""
        brief_id = owned_brief["id"]
        
        # Share with view access
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        # Try to patch as view-only collaborator
        response = requests.patch(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {collab_token}"},
            json={"notes": "Trying to edit"}
        )
        
        assert response.status_code == 403
        assert "read-only" in response.json().get("detail", "").lower()
        
        print(f"✓ View-only cannot PATCH: 403 returned")
    
    def test_edit_access_can_patch(self, demo_token, collab_token, owned_brief):
        """Test PATCH /api/briefs/{id}: edit access can update"""
        brief_id = owned_brief["id"]
        
        # Share with edit access
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "edit"}
        )
        
        # Patch as edit collaborator
        response = requests.patch(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {collab_token}"},
            json={"notes": "Edited by collaborator"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["notes"] == "Edited by collaborator"
        
        print(f"✓ Edit access can PATCH: update successful")
    
    def test_shared_user_can_export(self, demo_token, collab_token, owned_brief):
        """Test GET /api/briefs/{id}/export/excel and /pdf: shared users can download"""
        brief_id = owned_brief["id"]
        
        # Share with view access
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        # Export as collaborator
        excel_response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}/export/excel",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        assert excel_response.status_code == 200
        
        pdf_response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}/export/pdf",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        assert pdf_response.status_code == 200
        
        print(f"✓ Shared user can export: Excel and PDF both 200")
    
    def test_only_owner_can_delete(self, demo_token, collab_token, owned_brief):
        """Test DELETE /api/briefs/{id}: only owner can delete"""
        brief_id = owned_brief["id"]
        
        # Share with edit access
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "edit"}
        )
        
        # Try to delete as collaborator
        response = requests.delete(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        
        # Should fail - not owner
        assert response.status_code == 404, "Delete should fail for non-owner"
        
        print(f"✓ Only owner can delete: non-owner gets 404")
    
    def test_unshare_brief(self, demo_token, collab_token, owned_brief):
        """Test DELETE /api/briefs/{id}/share/{email} removes a share"""
        brief_id = owned_brief["id"]
        
        # Share first
        requests.post(
            f"{BASE_URL}/api/briefs/{brief_id}/share",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"emails": [COLLAB_EMAIL], "access": "view"}
        )
        
        # Unshare
        response = requests.delete(
            f"{BASE_URL}/api/briefs/{brief_id}/share/{COLLAB_EMAIL}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify collaborator is removed
        emails = [s["email"] for s in data.get("shared_with", [])]
        assert COLLAB_EMAIL not in emails
        
        # Verify collaborator can no longer access
        get_response = requests.get(
            f"{BASE_URL}/api/briefs/{brief_id}",
            headers={"Authorization": f"Bearer {collab_token}"}
        )
        assert get_response.status_code == 404
        
        print(f"✓ Unshare brief: collaborator removed and can no longer access")


class TestBundleEndpoint:
    """Bundle endpoint tests - GET /api/bundles/{bundle_id}"""
    
    def test_get_bundle_returns_all_briefs(self, demo_token):
        """Test GET /api/bundles/{bundle_id} returns all briefs in bundle"""
        test_file = "/tmp/multi_sheet.xlsx"
        if not os.path.exists(test_file):
            pytest.skip("Multi-sheet test file not found")
        
        # Create multi-team bundle
        with open(test_file, "rb") as f:
            upload_response = requests.post(
                f"{BASE_URL}/api/briefs/upload",
                headers={"Authorization": f"Bearer {demo_token}"},
                files={"file": ("multi_sheet.xlsx", f)},
                data={
                    "teams": "digital,print",
                    "campaign": f"TEST_Bundle_{int(time.time())}"
                }
            )
        
        if upload_response.status_code != 200:
            pytest.skip("Could not create bundle")
        
        bundle_id = upload_response.json()["bundle_id"]
        
        # Get bundle
        response = requests.get(
            f"{BASE_URL}/api/bundles/{bundle_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["bundle_id"] == bundle_id
        assert "briefs" in data
        assert len(data["briefs"]) == 2
        
        print(f"✓ GET bundle: {len(data['briefs'])} briefs returned")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
