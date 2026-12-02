import type {Request} from 'express';
export interface TokenUser{ id:number; email:string; }
export type AuthRequest=Request & {user?:TokenUser};