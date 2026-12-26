
import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';

import { User } from '../modules/users/entities/user.entity.js';
import { UserRole } from '../modules/users/entities/user-role.entity.js';
import { Role } from '../modules/roles/entities/role.entity.js';

config({ path: '.env' });

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5433),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [User, UserRole, Role],
  synchronize: false,
});

async function assignAdmin() {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    throw new Error(
      'Debes indicar el correo del usuario.',
    );
  }

  await dataSource.initialize();

  try {
    await dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const roleRepository = manager.getRepository(Role);
      const userRoleRepository = manager.getRepository(UserRole);

      const user = await userRepository.findOne({
        where: {
          email,
          isActive: true,
        },
      });

      if (!user) {
        throw new Error(
          'No existe un usuario activo con ese correo.',
        );
      }

      const adminRole = await roleRepository.findOne({
        where: {
          name: 'ADMIN',
        },
      });

      if (!adminRole) {
        throw new Error('No existe el rol ADMIN.');
      }

      const existingAssignment =
        await userRoleRepository.findOne({
          where: {
            userId: user.id,
            roleId: adminRole.id,
          },
        });

      if (existingAssignment) {
        console.log('El usuario ya tiene el rol ADMIN.');
        return;
      }

      const assignment = userRoleRepository.create({
        userId: user.id,
        roleId: adminRole.id,
      });

      await userRoleRepository.save(assignment);

      console.log('Rol ADMIN asignado correctamente.');
      console.log(`Usuario: ${user.email}`);
    });
  } finally {
    await dataSource.destroy();
  }
}

assignAdmin().catch((error: unknown) => {
  console.error('No se pudo asignar el rol ADMIN:', error);
  process.exitCode = 1;
});
