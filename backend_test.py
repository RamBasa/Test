import requests
import sys
import time
import json
from datetime import datetime
import io
from PIL import Image

class ImageToHTMLTester:
    def __init__(self, base_url="https://img-to-html-10.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.job_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else f"{self.api_url}/"
        headers = {}
        if data and not files:
            headers['Content-Type'] = 'application/json'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, timeout=30)
                else:
                    response = requests.post(url, json=data, headers=headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    print(f"   Response: {response.text[:200]}...")
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def create_test_image(self):
        """Create a simple test image"""
        img = Image.new('RGB', (200, 100), color='red')
        img_buffer = io.BytesIO()
        img.save(img_buffer, format='PNG')
        img_buffer.seek(0)
        return img_buffer

    def test_root_endpoint(self):
        """Test GET /api/ endpoint"""
        success, response = self.run_test(
            "Root API endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_upload_image(self):
        """Test POST /api/upload endpoint"""
        test_image = self.create_test_image()
        files = {'file': ('test.png', test_image, 'image/png')}
        
        success, response = self.run_test(
            "Upload image",
            "POST",
            "upload",
            200,
            files=files
        )
        
        if success and 'job_id' in response:
            self.job_id = response['job_id']
            print(f"   Job ID: {self.job_id}")
            return True
        return False

    def test_get_result(self):
        """Test GET /api/result/{job_id} endpoint"""
        if not self.job_id:
            print("❌ No job_id available for testing")
            return False
            
        success, response = self.run_test(
            "Get job result",
            "GET",
            f"result/{self.job_id}",
            200
        )
        
        if success:
            print(f"   Job Status: {response.get('status', 'unknown')}")
            print(f"   Pipeline Step: {response.get('pipeline_step', 'unknown')}")
            if response.get('error'):
                print(f"   Expected Error: {response['error'][:100]}...")
        
        return success

    def test_history_endpoint(self):
        """Test GET /api/history endpoint"""
        success, response = self.run_test(
            "Get history",
            "GET",
            "history",
            200
        )
        
        if success:
            print(f"   History items: {len(response)}")
            if response:
                print(f"   Latest job: {response[0].get('filename', 'unknown')}")
        
        return success

    def test_download_incomplete_job(self):
        """Test GET /api/download/{job_id} for incomplete job (should return error)"""
        if not self.job_id:
            print("❌ No job_id available for testing")
            return False
            
        # Wait a bit to ensure job is still processing or failed
        time.sleep(2)
        
        success, response = self.run_test(
            "Download incomplete job (should fail)",
            "GET",
            f"download/{self.job_id}",
            200  # This should return 200 with error message in JSON
        )
        
        if success and 'error' in response:
            print(f"   Expected error: {response['error']}")
            return True
        elif not success:
            # If it returns non-200, that's also acceptable for incomplete job
            print("   ✅ Correctly returned error status for incomplete job")
            return True
        
        return False

    def test_invalid_file_upload(self):
        """Test uploading invalid file type"""
        # Create a text file instead of image
        text_file = io.BytesIO(b"This is not an image")
        files = {'file': ('test.txt', text_file, 'text/plain')}
        
        success, response = self.run_test(
            "Upload invalid file type",
            "POST",
            "upload",
            200  # API returns 200 with error message
        )
        
        if success and 'error' in response:
            print(f"   Expected error: {response['error']}")
            return True
        
        return False

def main():
    print("🚀 Starting Image to HTML Automation Studio API Tests")
    print("=" * 60)
    
    tester = ImageToHTMLTester()
    
    # Test all endpoints
    tests = [
        tester.test_root_endpoint,
        tester.test_upload_image,
        tester.test_get_result,
        tester.test_history_endpoint,
        tester.test_download_incomplete_job,
        tester.test_invalid_file_upload
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
            tester.tests_run += 1
    
    # Print results
    print("\n" + "=" * 60)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())