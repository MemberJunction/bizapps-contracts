/********************************************************************************
* ALL ENTITIES - TypeGraphQL Type Class Definition - AUTO GENERATED FILE
* Generated Entities and Resolvers for Server
*
*   >>> DO NOT MODIFY THIS FILE!!!!!!!!!!!!
*   >>> YOUR CHANGES WILL BE OVERWRITTEN
*   >>> THE NEXT TIME THIS FILE IS GENERATED
*
**********************************************************************************/
import { Arg, Ctx, Int, Query, Resolver, Field, Float, ObjectType, InputType, Mutation,
            PubSub, PubSubEngine, ResolverBase, RunViewByIDInput, RunViewByNameInput, RunDynamicViewInput,
            AppContext, KeyValuePairInput, DeleteOptionsInput, GraphQLTimestamp as Timestamp,
            GetReadOnlyProvider, GetReadWriteProvider, RestoreContextInput } from '@memberjunction/server';
import { Metadata, EntityPermissionType, CompositeKey, UserInfo } from '@memberjunction/core'

import { MaxLength } from 'class-validator';
import * as mj_core_schema_server_object_types from '@memberjunction/server'


import { mjBizAppsContractsContractOrderEntity, mjBizAppsContractsContractTemplateModificationEntity, mjBizAppsContractsContractTemplateProvisionEntity, mjBizAppsContractsContractTemplateTypeEntity, mjBizAppsContractsContractTemplateEntity, mjBizAppsContractsContractTypeEntity, mjBizAppsContractsContractEntity } from '@mj-biz-apps/contracts-entities';
    

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Orders
//****************************************************************************
@ObjectType({ description: "An order this contract governs. The contract's renewal terms (annual increase, whether a discount continues) are copied to every subscription the order's lines created. Written when a deal closes with both a contract and an order, or by hand for an order the contract covers." })
export class mjBizAppsContractsContractOrder_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true, description: "The contract whose terms apply to the order."}) 
    @MaxLength(36)
    ContractID?: string;
        
    @Field({nullable: true, description: "The order the contract governs. Its subscriptions are found through its lines each time the terms are copied, so subscriptions created after the link still receive them."}) 
    @MaxLength(36)
    OrderID?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    Contract?: string;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    Order?: string;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Orders
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractOrderInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    ContractID?: string;

    @Field({ nullable: true })
    OrderID?: string;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Orders
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractOrderInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    ContractID?: string;

    @Field({ nullable: true })
    OrderID?: string;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Orders
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractOrderViewResult {
    @Field(() => [mjBizAppsContractsContractOrder_])
    Results: mjBizAppsContractsContractOrder_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractOrder_)
export class mjBizAppsContractsContractOrderResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractOrderViewResult)
    async RunmjBizAppsContractsContractOrderViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractOrderViewResult)
    async RunmjBizAppsContractsContractOrderViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractOrderViewResult)
    async RunmjBizAppsContractsContractOrderDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Orders';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractOrder_, { nullable: true })
    async mjBizAppsContractsContractOrder(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractOrder_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Orders', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractOrders')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Orders', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Orders', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractOrder_)
    async CreatemjBizAppsContractsContractOrder(
        @Arg('input', () => CreatemjBizAppsContractsContractOrderInput) input: CreatemjBizAppsContractsContractOrderInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Orders', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractOrder_)
    async UpdatemjBizAppsContractsContractOrder(
        @Arg('input', () => UpdatemjBizAppsContractsContractOrderInput) input: UpdatemjBizAppsContractsContractOrderInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Orders', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractOrder_)
    async DeletemjBizAppsContractsContractOrder(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Orders', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Template Modifications
//****************************************************************************
@ObjectType({ description: "What THIS contract changed about the standard agreement. Deliberately lean: it names a provision and carries what the contract says instead. Carries no ContractTemplateID — the provision belongs to exactly one template in every future, so the template derives through the provision, and a stored copy of a derivation can only agree or lie." })
export class mjBizAppsContractsContractTemplateModification_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true}) 
    @MaxLength(36)
    ContractID?: string;
        
    @Field({nullable: true, description: "The provision being modified — the structured identifier, and the only one. A server rule enforces what this replaces: the provision must belong to a template this contract incorporates."}) 
    @MaxLength(36)
    ContractTemplateProvisionID?: string;
        
    @Field({nullable: true, description: "What this contract says INSTEAD of the standard clause. Read as a pair with ContractTemplateProvision.ProvisionText."}) 
    ModificationText?: string;
        
    @Field({nullable: true, description: "Optional working note, e.g. who negotiated it."}) 
    Notes?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    Contract?: string;
        
    @Field({nullable: true}) 
    @MaxLength(20)
    ContractTemplateProvision?: string;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Modifications
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractTemplateModificationInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    ContractID?: string;

    @Field({ nullable: true })
    ContractTemplateProvisionID?: string;

    @Field({ nullable: true })
    ModificationText?: string;

    @Field({ nullable: true })
    Notes: string | null;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Modifications
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractTemplateModificationInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    ContractID?: string;

    @Field({ nullable: true })
    ContractTemplateProvisionID?: string;

    @Field({ nullable: true })
    ModificationText?: string;

    @Field({ nullable: true })
    Notes?: string | null;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Template Modifications
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractTemplateModificationViewResult {
    @Field(() => [mjBizAppsContractsContractTemplateModification_])
    Results: mjBizAppsContractsContractTemplateModification_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractTemplateModification_)
export class mjBizAppsContractsContractTemplateModificationResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractTemplateModificationViewResult)
    async RunmjBizAppsContractsContractTemplateModificationViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateModificationViewResult)
    async RunmjBizAppsContractsContractTemplateModificationViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateModificationViewResult)
    async RunmjBizAppsContractsContractTemplateModificationDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Template Modifications';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractTemplateModification_, { nullable: true })
    async mjBizAppsContractsContractTemplateModification(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractTemplateModification_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Template Modifications', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractTemplateModifications')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Template Modifications', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Template Modifications', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateModification_)
    async CreatemjBizAppsContractsContractTemplateModification(
        @Arg('input', () => CreatemjBizAppsContractsContractTemplateModificationInput) input: CreatemjBizAppsContractsContractTemplateModificationInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Template Modifications', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractTemplateModification_)
    async UpdatemjBizAppsContractsContractTemplateModification(
        @Arg('input', () => UpdatemjBizAppsContractsContractTemplateModificationInput) input: UpdatemjBizAppsContractsContractTemplateModificationInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Template Modifications', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateModification_)
    async DeletemjBizAppsContractsContractTemplateModification(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Template Modifications', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Template Provisions
//****************************************************************************
@ObjectType({ description: "The numbered clause list of a template version, and the home of all standard contract text. Hangs off ContractTemplate rather than standing alone because provision numbering belongs to a VERSION — the moment a new version renumbers, a single global list is wrong." })
export class mjBizAppsContractsContractTemplateProvision_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true}) 
    @MaxLength(36)
    ContractTemplateID?: string;
        
    @Field({nullable: true, description: "The clause number as the document writes it, e.g. \"3.5(b)\". Unique within its template."}) 
    @MaxLength(20)
    ProvisionNumber?: string;
        
    @Field({nullable: true, description: "The clause heading, e.g. \"Limitation of Liability\". This plus the number is what a person picks from."}) 
    @MaxLength(200)
    Title?: string;
        
    @Field({nullable: true, description: "The STANDARD wording of this clause. Read as a pair with ContractTemplateModification.ModificationText, which holds what a given contract says instead — a dispute needs the comparison, not either half."}) 
    ProvisionText?: string;
        
    @Field({nullable: true}) 
    Description?: string;
        
    @Field({nullable: true, description: "Collation key derived from ProvisionNumber: every run of digits zero-padded to six places, everything else upper-cased. Makes a plain SQL ORDER BY produce natural order ('1.9' before '1.10'), which ordering by ProvisionNumber cannot. READ-ONLY -- a persisted computed column; nobody should be able to set a sort key. Replaced the hand-maintained Sequence column, which had already collided in the seeded data."}) 
    @MaxLength(200)
    ProvisionSortKey?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field({nullable: true}) 
    @MaxLength(200)
    ContractTemplate?: string;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Provisions
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractTemplateProvisionInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    ContractTemplateID?: string;

    @Field({ nullable: true })
    ProvisionNumber?: string;

    @Field({ nullable: true })
    Title?: string;

    @Field({ nullable: true })
    ProvisionText?: string;

    @Field({ nullable: true })
    Description: string | null;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Provisions
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractTemplateProvisionInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    ContractTemplateID?: string;

    @Field({ nullable: true })
    ProvisionNumber?: string;

    @Field({ nullable: true })
    Title?: string;

    @Field({ nullable: true })
    ProvisionText?: string;

    @Field({ nullable: true })
    Description?: string | null;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Template Provisions
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractTemplateProvisionViewResult {
    @Field(() => [mjBizAppsContractsContractTemplateProvision_])
    Results: mjBizAppsContractsContractTemplateProvision_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractTemplateProvision_)
export class mjBizAppsContractsContractTemplateProvisionResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractTemplateProvisionViewResult)
    async RunmjBizAppsContractsContractTemplateProvisionViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateProvisionViewResult)
    async RunmjBizAppsContractsContractTemplateProvisionViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateProvisionViewResult)
    async RunmjBizAppsContractsContractTemplateProvisionDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Template Provisions';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractTemplateProvision_, { nullable: true })
    async mjBizAppsContractsContractTemplateProvision(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractTemplateProvision_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Template Provisions', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractTemplateProvisions')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Template Provisions', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Template Provisions', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateProvision_)
    async CreatemjBizAppsContractsContractTemplateProvision(
        @Arg('input', () => CreatemjBizAppsContractsContractTemplateProvisionInput) input: CreatemjBizAppsContractsContractTemplateProvisionInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Template Provisions', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractTemplateProvision_)
    async UpdatemjBizAppsContractsContractTemplateProvision(
        @Arg('input', () => UpdatemjBizAppsContractsContractTemplateProvisionInput) input: UpdatemjBizAppsContractsContractTemplateProvisionInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Template Provisions', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateProvision_)
    async DeletemjBizAppsContractsContractTemplateProvision(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Template Provisions', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Template Types
//****************************************************************************
@ObjectType({ description: "The kind of standard agreement (Master Agreement, Statement of Work). A lookup TABLE rather than a CHECK because the list is additive at runtime and a business user should be able to add one without a migration. Carries no behaviour." })
export class mjBizAppsContractsContractTemplateType_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true}) 
    @MaxLength(100)
    Name?: string;
        
    @Field({nullable: true}) 
    Description?: string;
        
    @Field({nullable: true, description: "Active | Inactive. Retiring a type hides it from pickers without touching the templates that used it."}) 
    @MaxLength(10)
    Status?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Types
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractTemplateTypeInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    Description: string | null;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Template Types
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractTemplateTypeInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    Description?: string | null;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Template Types
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractTemplateTypeViewResult {
    @Field(() => [mjBizAppsContractsContractTemplateType_])
    Results: mjBizAppsContractsContractTemplateType_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractTemplateType_)
export class mjBizAppsContractsContractTemplateTypeResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractTemplateTypeViewResult)
    async RunmjBizAppsContractsContractTemplateTypeViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateTypeViewResult)
    async RunmjBizAppsContractsContractTemplateTypeViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateTypeViewResult)
    async RunmjBizAppsContractsContractTemplateTypeDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Template Types';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractTemplateType_, { nullable: true })
    async mjBizAppsContractsContractTemplateType(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractTemplateType_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Template Types', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractTemplateTypes')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Template Types', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Template Types', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateType_)
    async CreatemjBizAppsContractsContractTemplateType(
        @Arg('input', () => CreatemjBizAppsContractsContractTemplateTypeInput) input: CreatemjBizAppsContractsContractTemplateTypeInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Template Types', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractTemplateType_)
    async UpdatemjBizAppsContractsContractTemplateType(
        @Arg('input', () => UpdatemjBizAppsContractsContractTemplateTypeInput) input: UpdatemjBizAppsContractsContractTemplateTypeInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Template Types', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplateType_)
    async DeletemjBizAppsContractsContractTemplateType(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Template Types', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Templates
//****************************************************************************
@ObjectType({ description: "One VERSION of a standard agreement — in practice the Master Agreement. Versions matter because each is published at its own dated URL that never goes away, so a customer stays bound to the text they signed. Carries no prose of its own: every clauses standard wording lives on its ContractTemplateProvision row." })
export class mjBizAppsContractsContractTemplate_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true}) 
    @MaxLength(200)
    Name?: string;
        
    @Field({nullable: true}) 
    @MaxLength(36)
    ContractTemplateTypeID?: string;
        
    @Field({nullable: true, description: "The version the document names itself, e.g. \"v6\". Free text, because it is the documents own label rather than something we derive."}) 
    @MaxLength(50)
    VersionLabel?: string;
        
    @Field({nullable: true, description: "When this version started being offered. NOT an effective date: a template becomes effective for a customer when THAT customer signs it, never on a calendar date. Naming it EffectiveDate would invite exactly the wrong query."}) 
    IntroducedDate?: Date;
        
    @Field({nullable: true, description: "The dated public URL a customer can open to read the standard terms. NULLABLE: reachability is enforceable by nothing (a well-formed dead link passes any format check), and the real rule is \"a URL OR an attached file\" — the file half attaching through __mj.FileEntityRecordLink, which cannot reference a record that does not exist yet, so on CREATE it is unsatisfiable in principle. A template with neither is INCOMPLETE rather than invalid; the derived IsUsable column on vwContractTemplates is what says so."}) 
    @MaxLength(1000)
    SourceURL?: string;
        
    @Field({nullable: true}) 
    Description?: string;
        
    @Field({nullable: true, description: "Publication lifecycle. 'Draft' -- freely editable, provisions may be added, changed and removed, and a contract may not NEWLY reference it. 'Published' -- the provisions are frozen against INSERT, UPDATE and DELETE by trg_ContractTemplateProvision_Immutability, and contracts may reference it. Publishing is ONE-WAY (enforced in ContractTemplateEntity): to change published terms, publish a new version -- that is what VersionLabel exists for. Existing references are never invalidated by this column; only new ones are policed, the same way ContractType.Status works."}) 
    @MaxLength(20)
    Status?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field({nullable: true}) 
    @MaxLength(100)
    ContractTemplateType?: string;
        
    @Field(() => Boolean, {nullable: true}) 
    IsUsable?: boolean;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Templates
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractTemplateInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    ContractTemplateTypeID?: string;

    @Field({ nullable: true })
    VersionLabel: string | null;

    @Field({ nullable: true })
    IntroducedDate: Date | null;

    @Field({ nullable: true })
    SourceURL: string | null;

    @Field({ nullable: true })
    Description: string | null;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Templates
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractTemplateInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    ContractTemplateTypeID?: string;

    @Field({ nullable: true })
    VersionLabel?: string | null;

    @Field({ nullable: true })
    IntroducedDate?: Date | null;

    @Field({ nullable: true })
    SourceURL?: string | null;

    @Field({ nullable: true })
    Description?: string | null;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Templates
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractTemplateViewResult {
    @Field(() => [mjBizAppsContractsContractTemplate_])
    Results: mjBizAppsContractsContractTemplate_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractTemplate_)
export class mjBizAppsContractsContractTemplateResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractTemplateViewResult)
    async RunmjBizAppsContractsContractTemplateViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateViewResult)
    async RunmjBizAppsContractsContractTemplateViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTemplateViewResult)
    async RunmjBizAppsContractsContractTemplateDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Templates';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractTemplate_, { nullable: true })
    async mjBizAppsContractsContractTemplate(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractTemplate_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Templates', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractTemplates')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Templates', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Templates', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplate_)
    async CreatemjBizAppsContractsContractTemplate(
        @Arg('input', () => CreatemjBizAppsContractsContractTemplateInput) input: CreatemjBizAppsContractsContractTemplateInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Templates', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractTemplate_)
    async UpdatemjBizAppsContractsContractTemplate(
        @Arg('input', () => UpdatemjBizAppsContractsContractTemplateInput) input: UpdatemjBizAppsContractsContractTemplateInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Templates', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractTemplate_)
    async DeletemjBizAppsContractsContractTemplate(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Templates', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contract Types
//****************************************************************************
@ObjectType({ description: "The kind of paper: Order Form, Statement of Work, Payment Link, Change Order. A lookup TABLE for the same reason as ContractTemplateType." })
export class mjBizAppsContractsContractType_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true}) 
    @MaxLength(100)
    Name?: string;
        
    @Field({nullable: true}) 
    Description?: string;
        
    @Field(() => Boolean, {nullable: true, description: "Whether paper is ever expected for this kind of contract. No for a Payment Link, which has an implied agreement and no signature. This is what stops such a contract asking forever for a document that will never arrive: \"awaiting the document\" is DERIVED as requires-it AND no-linked-file, never stored and never a status value."}) 
    RequiresExecutedDocument?: boolean;
        
    @Field({nullable: true, description: "Active | Inactive."}) 
    @MaxLength(10)
    Status?: string;
        
    @Field(() => Boolean, {nullable: true, description: "This type of contract may NOT name a ParentContractID -- it is a root agreement. Enforced in ContractEntityServer.ValidateAsync. Mutually exclusive with MustBeChild (CK_ContractType_RootOrChild); both false means no restriction on where in the tree this type may sit, which is the honest default."}) 
    MustBeRoot?: boolean;
        
    @Field(() => Boolean, {nullable: true, description: "This type of contract MUST name a ParentContractID -- a Change Order that amends nothing is not a change order, and would never appear in the original agreement's lineage. Enforced in ContractEntityServer.ValidateAsync. Mutually exclusive with MustBeRoot."}) 
    MustBeChild?: boolean;
        
    @Field(() => Boolean, {nullable: true, description: "This type of contract must carry its own ContractTemplateID -- the standard terms it incorporates. On the TYPE rather than inferred from the placement flags, because 'where in the tree' and 'does it need its own paper' are different questions and a future type could want any combination."}) 
    TemplateRequired?: boolean;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field(() => Boolean, {nullable: true, description: "Seeds Contract.AutoRenew when a new contract picks this type. NULL means the type has no opinion and the contract is left alone — which is why this is nullable where the contract's own column is not. Copied once, on an unsaved contract; never consulted afterwards and never enforced."}) 
    DefaultAutoRenew?: boolean;
        
    @Field(() => Int, {nullable: true, description: "Seeds Contract.RenewalNoticeDays — the notice WE owe the customer before a renewal price change. NULL means no default. A starting point for whoever reads the paper, not a term of any agreement."}) 
    DefaultRenewalNoticeDays?: number;
        
    @Field(() => Int, {nullable: true, description: "Seeds Contract.CancellationWindowDays — the notice the CUSTOMER owes us to cancel. Deliberately a separate default from the renewal notice even where a type sets them equal: one obligation is ours and the other theirs, and a single default would hide that."}) 
    DefaultCancellationWindowDays?: number;
        
    @Field(() => Float, {nullable: true, description: "Seeds Contract.AnnualIncreasePercent — the year-over-year uplift this kind of agreement usually carries. NULL means no default. Same precision as the column it seeds, so a legal default can never seed an unsaveable contract."}) 
    DefaultAnnualIncreasePercent?: number;
        
    @Field({nullable: true, description: "Stable machine code other apps and metadata use to find this type (for example ORDER_FORM). Unique. Unlike Name, it is not a label: renaming the type leaves the Code alone, and changing the Code breaks every caller that names it."}) 
    @MaxLength(50)
    Code?: string;
        
    @Field({nullable: true, description: "Which kind of standard agreement (ContractTemplateType) a contract of this type incorporates by default when TemplateRequired = 1. Nullable because types with TemplateRequired = 0 carry no template, and a type that leaves this NULL falls back to the newest Published, usable template across all template types."}) 
    @MaxLength(36)
    ContractTemplateTypeID?: string;
        
    @Field({nullable: true}) 
    @MaxLength(100)
    ContractTemplateType?: string;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Types
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractTypeInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    Description: string | null;

    @Field(() => Boolean, { nullable: true })
    RequiresExecutedDocument?: boolean;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => Boolean, { nullable: true })
    MustBeRoot?: boolean;

    @Field(() => Boolean, { nullable: true })
    MustBeChild?: boolean;

    @Field(() => Boolean, { nullable: true })
    TemplateRequired?: boolean;

    @Field(() => Boolean, { nullable: true })
    DefaultAutoRenew: boolean | null;

    @Field(() => Int, { nullable: true })
    DefaultRenewalNoticeDays: number | null;

    @Field(() => Int, { nullable: true })
    DefaultCancellationWindowDays: number | null;

    @Field(() => Float, { nullable: true })
    DefaultAnnualIncreasePercent: number | null;

    @Field({ nullable: true })
    Code?: string;

    @Field({ nullable: true })
    ContractTemplateTypeID: string | null;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contract Types
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractTypeInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    Name?: string;

    @Field({ nullable: true })
    Description?: string | null;

    @Field(() => Boolean, { nullable: true })
    RequiresExecutedDocument?: boolean;

    @Field({ nullable: true })
    Status?: string;

    @Field(() => Boolean, { nullable: true })
    MustBeRoot?: boolean;

    @Field(() => Boolean, { nullable: true })
    MustBeChild?: boolean;

    @Field(() => Boolean, { nullable: true })
    TemplateRequired?: boolean;

    @Field(() => Boolean, { nullable: true })
    DefaultAutoRenew?: boolean | null;

    @Field(() => Int, { nullable: true })
    DefaultRenewalNoticeDays?: number | null;

    @Field(() => Int, { nullable: true })
    DefaultCancellationWindowDays?: number | null;

    @Field(() => Float, { nullable: true })
    DefaultAnnualIncreasePercent?: number | null;

    @Field({ nullable: true })
    Code?: string;

    @Field({ nullable: true })
    ContractTemplateTypeID?: string | null;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contract Types
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractTypeViewResult {
    @Field(() => [mjBizAppsContractsContractType_])
    Results: mjBizAppsContractsContractType_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContractType_)
export class mjBizAppsContractsContractTypeResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractTypeViewResult)
    async RunmjBizAppsContractsContractTypeViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTypeViewResult)
    async RunmjBizAppsContractsContractTypeViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractTypeViewResult)
    async RunmjBizAppsContractsContractTypeDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contract Types';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContractType_, { nullable: true })
    async mjBizAppsContractsContractType(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContractType_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contract Types', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContractTypes')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contract Types', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contract Types', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContractType_)
    async CreatemjBizAppsContractsContractType(
        @Arg('input', () => CreatemjBizAppsContractsContractTypeInput) input: CreatemjBizAppsContractsContractTypeInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contract Types', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContractType_)
    async UpdatemjBizAppsContractsContractType(
        @Arg('input', () => UpdatemjBizAppsContractsContractTypeInput) input: UpdatemjBizAppsContractsContractTypeInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contract Types', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContractType_)
    async DeletemjBizAppsContractsContractType(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contract Types', key, options, provider, userPayload, pubSub);
    }
    
}

//****************************************************************************
// ENTITY CLASS for MJ_BizApps_Contracts: Contracts
//****************************************************************************
@ObjectType({ description: "The signed agreement — one row per piece of signed (or implied) paper, and the centre of the app. Carries NO hard reference to a Deal: sales creates contracts, so sales depends on this app and a reference upward would invert the dependency graph. The link is the typed polymorphic pair CreatingEntityID + CreatingRecordID." })
export class mjBizAppsContractsContract_ {
    @Field() 
    @MaxLength(36)
    ID: string;
        
    @Field({nullable: true, description: "CTR-000001, minted by spAssignNextContractNumber from the seq_ContractNumber database SEQUENCE. Unique. NULLABLE at the schema level because MJ cannot express 'NOT NULL, assigned by the server on insert' -- ContractEntityServer.Save() is what guarantees every contract has one. Gaps are normal and are not to be 'fixed': a save that fails after taking a number leaves one behind, and UQ_Contract_ContractNumber is what guarantees no two contracts share a number."}) 
    @MaxLength(50)
    ContractNumber?: string;
        
    @Field({nullable: true}) 
    @MaxLength(36)
    ContractTypeID?: string;
        
    @Field({nullable: true, description: "The SELLING company (__mj.Company) — which of OUR entities holds this agreement. Not the customer. Stored rather than derived because it is not reliably recoverable from the deal."}) 
    @MaxLength(36)
    CompanyID?: string;
        
    @Field({nullable: true, description: "The customer. NOT NULL: contracts are B2B here by definition, and the individual case lives entirely in orders. v1 allowed an organization-or-person XOR; that is gone."}) 
    @MaxLength(36)
    CustomerOrganizationID?: string;
        
    @Field({nullable: true, description: "Their named contact, optional."}) 
    @MaxLength(36)
    PrimaryContactPersonID?: string;
        
    @Field({nullable: true, description: "The agreement version this contract incorporates. Nullable because contract types with TemplateRequired = 0 (such as Change Order and Statement of Work) carry no standard agreement version of their own, and because a newly created contract leaves this empty when no Published, usable template exists yet."}) 
    @MaxLength(36)
    ContractTemplateID?: string;
        
    @Field({nullable: true, description: "Polymorphic reference part 1: the MJ Entity of the record that CREATED this contract, in practice Deals. A real foreign key to __mj.Entity — this is the half that is enforced, and the half that lets MJ resolve the pair generically. Same pattern accounting uses for JournalEntry provenance."}) 
    @MaxLength(36)
    CreatingEntityID?: string;
        
    @Field({nullable: true, description: "Polymorphic reference part 2: the creating records id. Soft by nature — it points at a record owned by an app this repo has no knowledge of. Set together with CreatingEntityID or not at all."}) 
    @MaxLength(450)
    CreatingRecordID?: string;
        
    @Field({nullable: true, description: "The contract this one amends. How a change order attaches: a change order is signed paper with its own PDF, dates and modifications, so it reuses this entity rather than getting one of its own. The original stays in force."}) 
    @MaxLength(36)
    ParentContractID?: string;
        
    @Field({nullable: true, description: "The contract that REPLACED this one, where an agreement was re-papered rather than amended. Also the sole source of the derived Superseded state, which is why the old CHECK tying it to a Status column disappeared with that column."}) 
    @MaxLength(36)
    SupersededByContractID?: string;
        
    @Field({nullable: true, description: "Direct link to the document in the signing provider (PandaDoc). The fallback that works before any integration exists, and when a storage sync has broken."}) 
    @MaxLength(1000)
    SigningProviderURL?: string;
        
    @Field({nullable: true, description: "When the agreement takes effect."}) 
    EffectiveDate?: Date;
        
    @Field({nullable: true, description: "When it was signed. May legitimately PRECEDE EffectiveDate — sign in December for a January start is the ordinary case. There is deliberately no constraint ordering the two; v1 had one and it rejected exactly the data a correct contract produces."}) 
    ExecutedDate?: Date;
        
    @Field({nullable: true, description: "When the current term ends. This is what drives the renewal watchlist and every expiry projection."}) 
    EndDate?: Date;
        
    @Field({nullable: true, description: "When the agreement ended early. Stored rather than derived: it is only recoverable from a successors effective date, and a contract can end with no successor at all when a customer simply leaves."}) 
    TerminatedDate?: Date;
        
    @Field(() => Boolean, {nullable: true, description: "Whether the agreement auto-renews, AS THE PAPER STATES IT. True or false, no third state. Distinct from the subscriptions operational setting in orders, which someone can change later; when the two disagree that is a finding, not a bug."}) 
    AutoRenew?: boolean;
        
    @Field(() => Int, {nullable: true, description: "Days of written notice we owe before a renewal price change, as stated in the agreement. NOT the same field as CancellationWindowDays even though many agreements set them equal — conflating them silently is how a notice obligation gets missed."}) 
    RenewalNoticeDays?: number;
        
    @Field(() => Int, {nullable: true, description: "Days of notice the customer owes to cancel without renewing."}) 
    CancellationWindowDays?: number;
        
    @Field(() => Float, {nullable: true, description: "The negotiated year-over-year uplift. Exists here because it exists nowhere else: the orders schema has no escalation concept of any kind, which is why a two-year agreement stepping up 10% in year two is recorded in no other system."}) 
    AnnualIncreasePercent?: number;
        
    @Field(() => Boolean, {nullable: true, description: "Whether the standard agreement was changed for this customer. ASSERTED by a person, not derived — its job is to say \"go read the PDF\" BEFORE anyone has recorded the modifications, and a derived flag would read false for every contract nobody has processed yet. One direction IS enforced server-side: if modification rows exist this must be true. It is never cleared automatically."}) 
    HasModifications?: boolean;
        
    @Field({nullable: true}) 
    Description?: string;
        
    @Field({nullable: true, description: "Free-text working notes for whoever is processing the contract."}) 
    Notes?: string;
        
    @Field() 
    _mj__CreatedAt: Date;
        
    @Field() 
    _mj__UpdatedAt: Date;
        
    @Field(() => Float, {nullable: true, description: "Predicted probability (0.0000 to 1.0000) that this commercial agreement will fail to renew prior to the required notice deadline."}) 
    PredictedNonRenewalRisk?: number;
        
    @Field({nullable: true, description: "Derived operational risk band classifying renewal risk: Low (<20%), Medium (20-50%), High (50-80%), Critical (>=80%)."}) 
    @MaxLength(20)
    PredictedRenewalRiskBand?: string;
        
    @Field({nullable: true, description: "Timestamp of the most recent predictive model scoring execution for this contract."}) 
    PredictedRenewalScoredAt?: Date;
        
    @Field(() => Int, {nullable: true, description: "The renewal-risk model's training label, recorded by the database: 0 when the contract was superseded (renewed), 1 when it was terminated or its term ended without renewal, NULL while the outcome is open. Written by trgContract_RecordNonRenewalOutcome on every save and by spRecordContractNonRenewalOutcomes when an end date passes; a value sent on save is replaced."}) 
    NonRenewalOutcome?: number;
        
    @Field(() => Boolean, {nullable: true, description: "Whether the paper says a first-term discount continues into renewal terms, for example a multi-year concession. Off by default: a discount lapses at renewal. Copied to the subscriptions of every order linked to this contract, where the renewal pass reads it."}) 
    CarryDiscountOnRenewal?: boolean;
        
    @Field({nullable: true, description: "Optional link to an MJ Doc ([__mj].[Artifact]) holding a versioned long-form document such as an Assembled Contract Draft, AI Contract Review Memo, or Executive Summary. Distinct from signed final PDFs attached via MJ: Files (Executed Agreement category) and from relational ContractTemplateProvision / ContractTemplateModification clause rows."}) 
    @MaxLength(36)
    DocumentArtifactID?: string;
        
    @Field({nullable: true}) 
    @MaxLength(100)
    ContractType?: string;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    Company?: string;
        
    @Field({nullable: true}) 
    @MaxLength(255)
    CustomerOrganization?: string;
        
    @Field({nullable: true}) 
    @MaxLength(250)
    PrimaryContactPerson?: string;
        
    @Field({nullable: true}) 
    @MaxLength(200)
    ContractTemplate?: string;
        
    @Field({nullable: true}) 
    @MaxLength(255)
    CreatingEntity?: string;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    ParentContract?: string;
        
    @Field({nullable: true}) 
    @MaxLength(50)
    SupersededByContract?: string;
        
    @Field({nullable: true}) 
    @MaxLength(255)
    DocumentArtifact?: string;
        
    @Field({nullable: true}) 
    @MaxLength(10)
    State?: string;
        
    @Field(() => Boolean, {nullable: true}) 
    IsAwaitingDocument?: boolean;
        
    @Field(() => Int, {nullable: true}) 
    DaysToEnd?: number;
        
    @Field({nullable: true}) 
    RenewalNoticeDeadline?: Date;
        
    @Field(() => Boolean, {nullable: true}) 
    IsInCancellationWindow?: boolean;
        
    @Field(() => Int, {nullable: true}) 
    TermLengthDays?: number;
        
    @Field(() => Int, {nullable: true}) 
    DaysUntilNoticeDeadline?: number;
        
    @Field(() => Int, {nullable: true}) 
    HasModificationsFlag?: number;
        
    @Field(() => Int, {nullable: true}) 
    AutoRenewFlag?: number;
        
    @Field(() => Int, {nullable: true}) 
    HasParentContract?: number;
        
    @Field(() => Int, {nullable: true}) 
    HasCancellationWindow?: number;
        
    @Field(() => Int, {nullable: true}) 
    HasAnnualIncrease?: number;
        
    @Field({nullable: true, description: "Persisted computed UUID extracted from CreatingRecordID (raw UUID or ID|<uuid>) for indexed native RLS polymorphic inheritance."}) 
    @MaxLength(36)
    CreatingRecordUUID?: string;
        
    @Field(() => [String], { nullable: true, description: `Field-level security: when non-null, the fields on this entity the calling user may read. Any other field arriving as null was withheld by the server rather than genuinely empty. Null for callers with no field restrictions.` })
    ReadableFields___?: string[];
        
}

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contracts
//****************************************************************************
@InputType()
export class CreatemjBizAppsContractsContractInput {
    @Field({ nullable: true })
    ID?: string;

    @Field({ nullable: true })
    ContractNumber: string | null;

    @Field({ nullable: true })
    ContractTypeID?: string;

    @Field({ nullable: true })
    CompanyID?: string;

    @Field({ nullable: true })
    CustomerOrganizationID?: string;

    @Field({ nullable: true })
    PrimaryContactPersonID: string | null;

    @Field({ nullable: true })
    ContractTemplateID: string | null;

    @Field({ nullable: true })
    CreatingEntityID: string | null;

    @Field({ nullable: true })
    CreatingRecordID: string | null;

    @Field({ nullable: true })
    ParentContractID: string | null;

    @Field({ nullable: true })
    SupersededByContractID: string | null;

    @Field({ nullable: true })
    SigningProviderURL: string | null;

    @Field({ nullable: true })
    EffectiveDate: Date | null;

    @Field({ nullable: true })
    ExecutedDate: Date | null;

    @Field({ nullable: true })
    EndDate: Date | null;

    @Field({ nullable: true })
    TerminatedDate: Date | null;

    @Field(() => Boolean, { nullable: true })
    AutoRenew?: boolean;

    @Field(() => Int, { nullable: true })
    RenewalNoticeDays: number | null;

    @Field(() => Int, { nullable: true })
    CancellationWindowDays: number | null;

    @Field(() => Float, { nullable: true })
    AnnualIncreasePercent: number | null;

    @Field(() => Boolean, { nullable: true })
    HasModifications?: boolean;

    @Field({ nullable: true })
    Description: string | null;

    @Field({ nullable: true })
    Notes: string | null;

    @Field(() => Float, { nullable: true })
    PredictedNonRenewalRisk: number | null;

    @Field({ nullable: true })
    PredictedRenewalRiskBand: string | null;

    @Field({ nullable: true })
    PredictedRenewalScoredAt: Date | null;

    @Field(() => Boolean, { nullable: true })
    CarryDiscountOnRenewal?: boolean;

    @Field({ nullable: true })
    DocumentArtifactID: string | null;

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    

//****************************************************************************
// INPUT TYPE for MJ_BizApps_Contracts: Contracts
//****************************************************************************
@InputType()
export class UpdatemjBizAppsContractsContractInput {
    @Field()
    ID: string;

    @Field({ nullable: true })
    ContractNumber?: string | null;

    @Field({ nullable: true })
    ContractTypeID?: string;

    @Field({ nullable: true })
    CompanyID?: string;

    @Field({ nullable: true })
    CustomerOrganizationID?: string;

    @Field({ nullable: true })
    PrimaryContactPersonID?: string | null;

    @Field({ nullable: true })
    ContractTemplateID?: string | null;

    @Field({ nullable: true })
    CreatingEntityID?: string | null;

    @Field({ nullable: true })
    CreatingRecordID?: string | null;

    @Field({ nullable: true })
    ParentContractID?: string | null;

    @Field({ nullable: true })
    SupersededByContractID?: string | null;

    @Field({ nullable: true })
    SigningProviderURL?: string | null;

    @Field({ nullable: true })
    EffectiveDate?: Date | null;

    @Field({ nullable: true })
    ExecutedDate?: Date | null;

    @Field({ nullable: true })
    EndDate?: Date | null;

    @Field({ nullable: true })
    TerminatedDate?: Date | null;

    @Field(() => Boolean, { nullable: true })
    AutoRenew?: boolean;

    @Field(() => Int, { nullable: true })
    RenewalNoticeDays?: number | null;

    @Field(() => Int, { nullable: true })
    CancellationWindowDays?: number | null;

    @Field(() => Float, { nullable: true })
    AnnualIncreasePercent?: number | null;

    @Field(() => Boolean, { nullable: true })
    HasModifications?: boolean;

    @Field({ nullable: true })
    Description?: string | null;

    @Field({ nullable: true })
    Notes?: string | null;

    @Field(() => Float, { nullable: true })
    PredictedNonRenewalRisk?: number | null;

    @Field({ nullable: true })
    PredictedRenewalRiskBand?: string | null;

    @Field({ nullable: true })
    PredictedRenewalScoredAt?: Date | null;

    @Field(() => Boolean, { nullable: true })
    CarryDiscountOnRenewal?: boolean;

    @Field({ nullable: true })
    DocumentArtifactID?: string | null;

    @Field(() => [KeyValuePairInput], { nullable: true })
    OldValues___?: KeyValuePairInput[];

    @Field(() => RestoreContextInput, { nullable: true })
    RestoreContext___?: RestoreContextInput;
}
    
//****************************************************************************
// RESOLVER for MJ_BizApps_Contracts: Contracts
//****************************************************************************
@ObjectType()
export class RunmjBizAppsContractsContractViewResult {
    @Field(() => [mjBizAppsContractsContract_])
    Results: mjBizAppsContractsContract_[];

    @Field(() => String, {nullable: true})
    UserViewRunID?: string;

    @Field(() => Int, {nullable: true})
    RowCount: number;

    @Field(() => Int, {nullable: true})
    TotalRowCount: number;

    @Field(() => Int, {nullable: true})
    ExecutionTime: number;

    @Field({nullable: true})
    ErrorMessage?: string;

    @Field(() => Boolean, {nullable: false})
    Success: boolean;
}

@Resolver(mjBizAppsContractsContract_)
export class mjBizAppsContractsContractResolver extends ResolverBase {
    @Query(() => RunmjBizAppsContractsContractViewResult)
    async RunmjBizAppsContractsContractViewByID(@Arg('input', () => RunViewByIDInput) input: RunViewByIDInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractViewResult)
    async RunmjBizAppsContractsContractViewByName(@Arg('input', () => RunViewByNameInput) input: RunViewByNameInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        return super.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    @Query(() => RunmjBizAppsContractsContractViewResult)
    async RunmjBizAppsContractsContractDynamicView(@Arg('input', () => RunDynamicViewInput) input: RunDynamicViewInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        input.EntityName = 'MJ_BizApps_Contracts: Contracts';
        return super.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }
    @Query(() => mjBizAppsContractsContract_, { nullable: true })
    async mjBizAppsContractsContract(@Arg('ID', () => String) ID: string, @Ctx() { userPayload, providers }: AppContext, @PubSub() pubSub: PubSubEngine): Promise<mjBizAppsContractsContract_ | null> {
        this.CheckUserReadPermissions('MJ_BizApps_Contracts: Contracts', userPayload);
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        const sSQL = `SELECT * FROM ${provider.QuoteSchemaAndView('__mj_BizAppsContracts', 'vwContracts')} WHERE ${provider.QuoteIdentifier('ID')}=${provider.BuildParameterPlaceholder(0)} ` + this.getRowLevelSecurityWhereClause(provider, 'MJ_BizApps_Contracts: Contracts', userPayload, EntityPermissionType.Read, 'AND');
        const rows = await provider.ExecuteSQL(sSQL, [ID], undefined, this.GetUserFromPayload(userPayload));
        const result = await this.MapFieldNamesToCodeNames('MJ_BizApps_Contracts: Contracts', rows && rows.length > 0 ? rows[0] : null, this.GetUserFromPayload(userPayload));
        return result;
    }
    
    @Mutation(() => mjBizAppsContractsContract_)
    async CreatemjBizAppsContractsContract(
        @Arg('input', () => CreatemjBizAppsContractsContractInput) input: CreatemjBizAppsContractsContractInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.CreateRecord('MJ_BizApps_Contracts: Contracts', input, provider, userPayload, pubSub)
    }
        
    @Mutation(() => mjBizAppsContractsContract_)
    async UpdatemjBizAppsContractsContract(
        @Arg('input', () => UpdatemjBizAppsContractsContractInput) input: UpdatemjBizAppsContractsContractInput,
        @Ctx() { providers, userPayload }: AppContext,
        @PubSub() pubSub: PubSubEngine
    ) {
        const provider = GetReadWriteProvider(providers);
        return this.UpdateRecord('MJ_BizApps_Contracts: Contracts', input, provider, userPayload, pubSub);
    }
    
    @Mutation(() => mjBizAppsContractsContract_)
    async DeletemjBizAppsContractsContract(@Arg('ID', () => String) ID: string, @Arg('options___', () => DeleteOptionsInput) options: DeleteOptionsInput, @Ctx() { providers, userPayload }: AppContext, @PubSub() pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        const key = new CompositeKey([{FieldName: 'ID', Value: ID}]);
        return this.DeleteRecord('MJ_BizApps_Contracts: Contracts', key, options, provider, userPayload, pubSub);
    }
    
}