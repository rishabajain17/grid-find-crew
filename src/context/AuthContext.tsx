
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { UserType } from '@/types/database.types';
import { toast } from "sonner";
import { User, Session } from '@supabase/supabase-js';

export interface UserProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  user_type: UserType | null;
  bio?: string | null;
  location?: string | null;
  license_number?: string | null;
  experience_years?: number | null;
  skills?: string[] | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  userType: UserType | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, userType: UserType, fullName: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: any }>;
  getDashboardUrl: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [userType, setUserType] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch user profile from database
  const fetchProfile = async (userId: string): Promise<UserProfile | null> => {
    try {
      console.log('Fetching profile for user:', userId);
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
        return null;
      }

      if (!data) {
        console.log('No profile found for user:', userId);
        return null;
      }

      console.log('Profile fetched successfully:', data);
      return data as UserProfile;
    } catch (error) {
      console.error('Profile fetch error:', error);
      return null;
    }
  };

  // Initialize auth state
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        // Get initial session
        const { data: { session: initialSession } } = await supabase.auth.getSession();
        
        if (mounted) {
          if (initialSession?.user) {
            setSession(initialSession);
            setUser(initialSession.user);
            
            // Fetch profile
            const userProfile = await fetchProfile(initialSession.user.id);
            if (userProfile && mounted) {
              setProfile(userProfile);
              setUserType(userProfile.user_type);
            }
          }
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state changed:', event, session?.user?.id);
        
        if (mounted) {
          setSession(session);
          setUser(session?.user ?? null);
          
          if (session?.user) {
            // Fetch profile when user signs in
            setTimeout(async () => {
              const userProfile = await fetchProfile(session.user.id);
              if (userProfile && mounted) {
                setProfile(userProfile);
                setUserType(userProfile.user_type);
              }
            }, 0);
          } else {
            setProfile(null);
            setUserType(null);
          }
          
          if (!session) {
            setIsLoading(false);
          }
        }
      }
    );

    initializeAuth();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      console.log('Signing in user:', email);
      setIsLoading(true);
      
      const { data, error } = await supabase.auth.signInWithPassword({ 
        email, 
        password 
      });
      
      if (error) {
        console.error('Sign in error:', error);
        setIsLoading(false);
        return { error };
      }
      
      console.log('Sign in successful');
      // Profile will be fetched by the auth state change listener
      return { error: null };
    } catch (error) {
      console.error('Sign in exception:', error);
      setIsLoading(false);
      return { error };
    }
  };

  const signUp = async (email: string, password: string, userType: UserType, fullName: string) => {
    try {
      console.log('Signing up user:', email, 'as', userType, 'with name:', fullName);
      setIsLoading(true);
      
      // Step 1: Sign up the user with metadata
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            user_type: userType,
          }
        },
      });
      
      if (error) {
        console.error('Sign up error:', error);
        setIsLoading(false);
        return { error };
      }

      if (!data?.user) {
        console.error('No user data returned from signUp');
        setIsLoading(false);
        return { error: new Error('Failed to create user account') };
      }

      console.log('Sign up successful, user created:', data.user.id);
      
      // Step 2: Create profile manually if trigger didn't work
      try {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({
            id: data.user.id,
            full_name: fullName,
            user_type: userType,
            avatar_url: null,
            bio: null,
            location: null,
            license_number: null,
            experience_years: null,
            skills: null
          });
          
        if (profileError) {
          console.error('Profile creation error:', profileError);
          // Don't fail the signup if profile creation fails
          toast.error("Account created but profile setup incomplete. Please try logging in.");
        } else {
          console.log('Profile created successfully');
        }
      } catch (profileError) {
        console.error('Profile creation exception:', profileError);
      }

      setIsLoading(false);
      return { error: null };
    } catch (error) {
      console.error('Sign up exception:', error);
      setIsLoading(false);
      return { error };
    }
  };

  const signOut = async () => {
    console.log('Signing out...');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }
      
      // Clear state
      setUser(null);
      setSession(null);
      setProfile(null);
      setUserType(null);
      
      toast.success("Signed out successfully");
    } catch (error) {
      console.error('Sign out error:', error);
      toast.error("Failed to sign out");
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) {
      return { error: new Error('User not authenticated') };
    }

    try {
      console.log('Updating profile for:', user.id, updates);
      
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);
        
      if (error) {
        console.error('Error updating profile:', error);
        return { error };
      }
      
      // Fetch updated profile
      const updatedProfile = await fetchProfile(user.id);
      if (updatedProfile) {
        setProfile(updatedProfile);
        if (updates.user_type) setUserType(updates.user_type);
      }
      
      return { error: null };
    } catch (error) {
      console.error('Update profile exception:', error);
      return { error };
    }
  };

  const getDashboardUrl = (): string => {
    if (!userType) {
      return '/';
    }
    
    switch (userType) {
      case 'team':
        return '/dashboard/team';
      case 'driver':
        return '/dashboard/driver';
      case 'engineer':
        return '/dashboard/engineer';
      case 'management':
        return '/dashboard/management';
      case 'admin':
        return '/dashboard/admin';
      default:
        return '/';
    }
  };

  const value = {
    user,
    session,
    profile,
    userType,
    isLoading,
    signIn,
    signUp,
    signOut,
    updateProfile,
    getDashboardUrl,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
