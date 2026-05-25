import { Outlet, Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';

const AuthLayout = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-orange-50 flex">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-600 to-primary-800 p-12 flex-col justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center">
            <Leaf className="w-6 h-6 text-primary-600" />
          </div>
          <span className="text-2xl font-bold text-white">ResQ-Food</span>
        </Link>
        
        <div className="space-y-6">
          <h1 className="text-4xl font-bold text-white leading-tight">
            Save Food,<br />Feed Communities
          </h1>
          <p className="text-primary-100 text-lg">
            Join thousands of vendors and users working together to reduce food waste 
            and fight hunger in our communities.
          </p>
          
          <div className="grid grid-cols-3 gap-4 pt-8">
            <div className="text-center">
              <div className="text-3xl font-bold text-white">10K+</div>
              <div className="text-primary-200 text-sm">Meals Saved</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-white">500+</div>
              <div className="text-primary-200 text-sm">Vendors</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-white">5K+</div>
              <div className="text-primary-200 text-sm">Users</div>
            </div>
          </div>
        </div>
        
        <p className="text-primary-200 text-sm">
          © 2026 ResQ-Food. Making a difference, one meal at a time.
        </p>
      </div>
      
      {/* Right side - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
