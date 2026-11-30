import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany, Admin } from 'typeorm';
import {Auditable} from "../../common/base-entity";

@Entity('admin_roles') // Table name in the database
export class AdminRole extends Auditable{
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 255 })
    name: string;

    @Column({ type: 'text' })
    module_access: string;

    @Column({ type: 'boolean', default: true })
    status: boolean;

}
