// import {Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
// import {Auditable} from "../../common/base-entity";
// import {QuotationRequestVendorMessage} from "./quotation-request-vendor-message.entity";
//
// @Entity('quotation_documents')
// export class QuotationRequestDocument extends Auditable{
//
//     @PrimaryGeneratedColumn()
//     id: number;
//
//     @Column({ type: 'varchar', length: 150 })
//     fileName: string;
//
//     @ManyToOne(() => QuotationRequestVendorMessage, (obj) => obj.quotationRequestDocuments)
//     quotationRequestVendorMessage: QuotationRequestVendorMessage;
//
// }
