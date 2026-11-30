import { Exclude } from 'class-transformer';
import {
    CreateDateColumn,
    UpdateDateColumn,
    VersionColumn,
    Column,
    PrimaryGeneratedColumn
} from 'typeorm';

export abstract class Auditable {

    @Exclude()
    @Column({ name: 'created_by', nullable: true })
    created_by: number;

    @Exclude()
    @Column({ name: 'created_by_role_type', nullable: true })
    created_by_role_type: string;

    @CreateDateColumn({ name: 'created_datetime', type: 'timestamp' })
    created_datetime: Date;

    @Exclude()
    @Column({ name: 'modified_by_role_type', nullable: true })
    modified_by_role_type: string;

    @Exclude()
    @Column({ name: 'modified_by', nullable: true })
    modified_by: number;

    @UpdateDateColumn({ name: 'modified_datetime', type: 'timestamp'})
    modified_datetime: Date;

    @Exclude()
    @VersionColumn({ name: 'version' })
    version: number;
}
