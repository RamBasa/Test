import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { User, Settings, LogOut } from 'lucide-react';

const Navbar = () => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'Outfit, sans-serif' }}>
            <span className="italic text-gray-900">tag.</span> <span className="font-light text-gray-700">| Briefing Tool</span>
          </div>
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              data-testid="user-avatar"
              className="cursor-pointer outline-none focus:outline-none"
            >
              <Avatar className="h-10 w-10 ring-2 ring-gray-200 hover:ring-gray-400 transition-all">
                <AvatarImage
                  src="https://images.unsplash.com/photo-1649433658557-54cf58577c68?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwyfHxwcm9mZXNzaW9uYWwlMjBwcm9maWxlJTIwcGljdHVyZSUyMHBvcnRyYWl0fGVufDB8fHx8MTc3NTczMDk3OXww&ixlib=rb-4.1.0&q=85"
                  alt="User"
                />
                <AvatarFallback className="bg-gray-100 text-gray-900">U</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-48 bg-white border-gray-200 text-gray-900"
            data-testid="user-dropdown-menu"
          >
            <DropdownMenuItem
              data-testid="profile-menu-item"
              className="cursor-pointer hover:bg-gray-100 focus:bg-gray-100"
            >
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="settings-menu-item"
              className="cursor-pointer hover:bg-gray-100 focus:bg-gray-100"
            >
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="logout-menu-item"
              className="cursor-pointer hover:bg-gray-100 focus:bg-gray-100"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
};

export default Navbar;