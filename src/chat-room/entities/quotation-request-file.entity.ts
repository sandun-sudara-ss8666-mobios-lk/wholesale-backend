import {Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Auditable} from "../../common/base-entity";
import {ChatMessage} from "./chat-messages.entity";

@Entity('quotation_documents')
export class QuotationRequestDocument extends Auditable{

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 150 })
    fileName: string;

    @ManyToOne(() => ChatMessage, (obj) => obj.quotationRequestDocuments)
    chatMessage: ChatMessage;

}
