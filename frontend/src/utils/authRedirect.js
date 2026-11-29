/**
 * Resolves the post-authentication route based on explicit redirect query param
 * or the authenticated user's role.
 */
export const getPostAuthDestination = (role, redirectUrl = '') => {
  if (redirectUrl && redirectUrl.startsWith('/')) {
    return redirectUrl;
  }
  switch (role) {
    case 'ROLE_ADMIN':
      return '/admin/dashboard';
    case 'ROLE_STAFF':
      return '/staff/dashboard';
    case 'ROLE_TRAINER':
      return '/trainer/dashboard';
    default:
      return '/client/dashboard';
  }
};
