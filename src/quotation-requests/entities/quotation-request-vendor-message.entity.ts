// import {Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
// import {ProductType} from "../../product-type/entities/product-type.entity";
// import {Auditable} from "../../common/base-entity";
// import {Vendor} from "../../vendor/entities/vendor.entity";
// import {QuotationRequest} from "./quotation-request.entity";
// // import {QuotationRequestDocument} from "./quotation-request-file.entity";
//
// @Entity('quotation_request_messages')
// export class QuotationRequestVendorMessage extends Auditable{
//
//     @PrimaryGeneratedColumn()
//     id: number;
//
//     @Column({ type: 'varchar', length: 2 })
//     is_read: string;
//
//     @Column({ type: 'varchar', length: 2 })
//     is_vendor: string;
//
//     @Column({ type: 'varchar', length: 100 })
//     comment: string;
//
//     @ManyToOne(() => Vendor, (obj) => obj.quotationRequestVendorMessages)
//     vendor: Vendor;
//
//     @ManyToOne(() => QuotationRequest, (obj) => obj.quotationRequestVendorMessages)
//     quotationRequest: QuotationRequest;
//
//     // @OneToMany(() => QuotationRequestDocument, (o) => o.quotationRequestVendorMessage)
//     // quotationRequestDocuments: QuotationRequestDocument[];
// }
