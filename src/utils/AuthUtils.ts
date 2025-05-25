
import { supabase } from '@/integrations/supabase/client';
import { UserType } from '@/types/database.types';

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

/**
 * Fetches a user profile from the database
 */
export const fetchUserProfile = async (userId: string): Promise<UserProfile | null> => {
  try {
    console.log('AuthUtils: Fetching profile for user:', userId);
    
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('AuthUtils: Error fetching profile:', error);
      return null;
    }

    if (!data) {
      console.log('AuthUtils: No profile found for user:', userId);
      return null;
    }

    console.log('AuthUtils: Profile found:', data);
    return data as UserProfile;
  } catch (error) {
    console.error('AuthUtils: Profile fetch error:', error);
    return null;
  }
};

/**
 * Updates a user profile in the database
 */
export const updateUserProfile = async (userId: string, updates: Partial<UserProfile>): Promise<UserProfile | null> => {
  try {
    console.log('AuthUtils: Updating profile for user:', userId, updates);
    
    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId);
      
    if (error) {
      console.error('AuthUtils: Error updating profile:', error);
      return null;
    }
    
    // Fetch the updated profile
    return await fetchUserProfile(userId);
  } catch (error) {
    console.error('AuthUtils: Profile update error:', error);
    return null;
  }
};

/**
 * Helper function to determine dashboard URL based on user type
 */
export const getDashboardUrl = (userType: UserType | null): string => {
  console.log('AuthUtils: Getting dashboard URL for userType:', userType);
  
  if (!userType) {
    console.warn('AuthUtils: No valid user type found, using fallback');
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
      console.warn('AuthUtils: Unknown user type:', userType);
      return '/';
  }
};
