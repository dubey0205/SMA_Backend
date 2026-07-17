'use strict';

/**
 * Identity composition — builds the identity foundation and returns everything
 * the application needs to wire it in: middleware (authentication + School
 * Context resolution), routers (auth + identity reads), and the shared services
 * (used by the resolver and, later, by workflows).
 *
 * This is the mock composition: it constructs Mock repositories over the shared
 * in-memory store. When Prisma arrives, only the repository construction here
 * (or a feature-flag branch) changes — services, controllers, and middleware are
 * untouched.
 *
 * @param {object} deps
 * @param {import('../database/InMemoryStore').InMemoryStore} deps.store
 * @param {import('../shared/logging/logger').Logger} deps.logger
 */
function buildIdentity({ store, logger }) {
  const log = logger.child({ module: 'identity' });

  // Repositories (mock; implement IRepository)
  const SchoolRepository = require('./repositories/SchoolRepository');
  const CampusRepository = require('./repositories/CampusRepository');
  const AcademicYearRepository = require('./repositories/AcademicYearRepository');
  const RoleRepository = require('./repositories/RoleRepository');
  const PermissionRepository = require('./repositories/PermissionRepository');
  const UserRepository = require('./repositories/UserRepository');
  const GuardianRepository = require('./repositories/GuardianRepository');

  const repositories = {
    school: new SchoolRepository(store),
    campus: new CampusRepository(store),
    academicYear: new AcademicYearRepository(store),
    role: new RoleRepository(store),
    permission: new PermissionRepository(store),
    user: new UserRepository(store),
    guardian: new GuardianRepository(store),
  };

  // Services
  const SchoolService = require('./services/SchoolService');
  const CampusService = require('./services/CampusService');
  const AcademicYearService = require('./services/AcademicYearService');
  const RoleService = require('./services/RoleService');
  const PermissionService = require('./services/PermissionService');
  const UserService = require('./services/UserService');
  const GuardianService = require('./services/GuardianService');

  const services = {
    schoolService: new SchoolService({ repository: repositories.school, logger: log }),
    campusService: new CampusService({ repository: repositories.campus, logger: log }),
    academicYearService: new AcademicYearService({ repository: repositories.academicYear, logger: log }),
    roleService: new RoleService({ repository: repositories.role, logger: log }),
    permissionService: new PermissionService({ repository: repositories.permission, logger: log }),
    userService: new UserService({ repository: repositories.user, logger: log }),
    guardianService: new GuardianService({ repository: repositories.guardian, logger: log }),
  };

  // Auth + authorization skeletons
  const AuthService = require('./auth/AuthService');
  const AuthorizationService = require('./authorization/AuthorizationService');
  const AuthController = require('./auth/AuthController');
  const { createAuthMiddleware, requireAuth } = require('./auth/authMiddleware');
  const { createAuthRouter } = require('./auth/auth.routes');

  const authService = new AuthService({ userService: services.userService, logger: log });
  const authorizationService = new AuthorizationService();
  const authController = new AuthController({ authService });
  const authenticate = createAuthMiddleware(authService);
  const authRouter = createAuthRouter({ controller: authController, requireAuth });

  // School Context resolver (STEP 4)
  const { createSchoolContext } = require('../shared/middleware/schoolContext');
  const schoolContext = createSchoolContext({
    userService: services.userService,
    roleService: services.roleService,
    academicYearService: services.academicYearService,
  });

  // Identity read surface
  const IdentityController = require('./IdentityController');
  const { createIdentityRouter } = require('./identity.routes');
  const identityController = new IdentityController(services);
  const identityRouter = createIdentityRouter({ controller: identityController, requireAuth, authorizationService });

  return {
    services,
    authService,
    authorizationService,
    middleware: { authenticate, requireAuth, schoolContext },
    routers: { auth: authRouter, identity: identityRouter },
  };
}

module.exports = { buildIdentity };
