import {DurableObject} from 'cloudflare:workers';
import {Directory, networkPrefix} from './directory.mjs';

export class Rooms extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.directory = new Directory((query,...args) => ctx.storage.sql.exec(query,...args).toArray());
        this.salt = ctx.storage.kv.get('salt') ?? crypto.randomUUID();
        ctx.storage.kv.put('salt',this.salt);
    }

    async request(body, prefix) {
        const bytes = new TextEncoder().encode(this.salt + prefix);
        const network = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
        if (['create','join'].includes(body.action) && !await this.ctx.storage.getAlarm())
            await this.ctx.storage.setAlarm(Date.now()+60000);
        try {
            return {status:200,data:this.directory.run(body,network)};
        } catch (error) {
            if (!error.status) throw error;
            return {status:error.status,data:{error:error.message}};
        }
    }

    async alarm() {
        if (this.directory.prune()) await this.ctx.storage.setAlarm(Date.now()+60000);
        else this.ctx.storage.kv.put('salt',this.salt=crypto.randomUUID());
    }
}

export default {
    async fetch(request,env) {
        const url=new URL(request.url);
        if (url.pathname!=='/multiplayer') return new Response(null,{status:404});
        const origin=request.headers.get('Origin');
        if (origin!==env.GAME_ORIGIN) return new Response(null,{status:403});
        const headers={
            'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Methods':'POST',
            'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Max-Age':'3600',
            'Cache-Control':'no-store', 'Vary':'Origin', 'X-Content-Type-Options':'nosniff',
        };
        if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
        const reject=status=>Response.json({error:'Invalid room request.'},{status,headers});
        if (request.method!=='POST') return reject(405);
        if (request.headers.get('Content-Type')?.split(';')[0]!=='application/json') return reject(415);
        const prefix=networkPrefix(request.headers.get('CF-Connecting-IP'));
        if (!prefix) return reject(403);
        if (!request.body || Number(request.headers.get('Content-Length'))>26000) return reject(413);
        const bytes=new Uint8Array(26000);
        let offset=0, body;
        for await (const chunk of request.body) {
            if (offset+chunk.length>bytes.length) return reject(413);
            bytes.set(chunk,offset);
            offset+=chunk.length;
        }
        try { body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset))); }
        catch { return reject(400); }
        if (typeof body?.action!=='string') return reject(400);
        const {status,data}=await env.ROOMS.getByName('rooms-v1').request(body,prefix);
        return Response.json(data,{status,headers});
    },
};
