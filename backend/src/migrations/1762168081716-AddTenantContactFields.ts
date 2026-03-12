import { MigrationInterface, QueryRunner } from "typeorm";

export class AddTenantContactFields1762168081716 implements MigrationInterface {
    name = 'AddTenantContactFields1762168081716'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenants" ADD "email" character varying`);
        await queryRunner.query(`ALTER TABLE "tenants" ADD "phoneNumber" character varying`);
        await queryRunner.query(`ALTER TABLE "tenants" ADD "fullName" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenants" DROP COLUMN "fullName"`);
        await queryRunner.query(`ALTER TABLE "tenants" DROP COLUMN "phoneNumber"`);
        await queryRunner.query(`ALTER TABLE "tenants" DROP COLUMN "email"`);
    }
}

