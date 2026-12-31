#!/usr/bin/env python3
"""Offline-only preview config generator/route checker. Never calls Cloudflare."""
import argparse, json, pathlib, re, sys, tomllib, uuid

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORKER = 'jmc-events-preview'
DB = 'jmc-events-preview'
BUCKET = 'jmc-events-preview-images'
ROUTE = 'auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/*'
ZONE = 'justminecraft.org'

def parse_routes(doc):
    rows = doc.get('result') if isinstance(doc, dict) else doc
    if not isinstance(rows, list):
        raise ValueError('Expected a full array of Cloudflare zone Worker route records.')
    if isinstance(doc,dict):
        if doc.get('success') is False:
            raise ValueError('Route export was not successful.')
        info=doc.get('result_info') or {}
        if info.get('total_pages',1)>1 or info.get('total_count',len(rows))>len(rows):
            raise ValueError('Route export is incomplete; gather all pages.')
    for row in rows:
        if not isinstance(row,dict) or not isinstance(row.get('pattern'),str):
            raise ValueError('Malformed route export.')
    return rows

def intersect_more_specific(pattern):
    p=re.sub(r'^https?://','',pattern,flags=re.I)
    host,sep,tail=p.partition('/')
    host=host.lower()
    target_host='auth.justminecraft.org'
    if host!=target_host and not (host.startswith('*') and target_host.endswith(host[1:])):
        return False
    # Any route on a matching host whose path is inside the planned prefix
    # is conservatively treated as a conflict. Less-specific parent routes
    # are preserved. Route patterns are case-sensitive in their path.
    prefix=ROUTE.split('/',1)[1][:-1]
    return bool(sep and tail.startswith(prefix))

def verify(cfg, allow_route):
    if set(cfg) - {'name','main','compatibility_date','workers_dev','preview_urls','d1_databases','r2_buckets','services','routes'}:
        raise ValueError('Unexpected config keys; do not include shared resources.')
    if cfg.get('name')!=WORKER or cfg.get('workers_dev') is not False or cfg.get('preview_urls') is not False:
        raise ValueError('Unexpected Worker name or public Worker URL flag.')
    if cfg.get('main')!='worker.mjs':
        raise ValueError('Wrong Worker entry point.')
    ds=cfg.get('d1_databases',[])
    if len(ds)!=1 or ds[0].get('binding')!='EVENTS_DB' or ds[0].get('database_name')!=DB or ds[0].get('migrations_dir')!='migrations':
        raise ValueError('Unexpected D1 binding/resource.')
    uuid.UUID(ds[0]['database_id'])
    bs=cfg.get('r2_buckets',[])
    if bs!=[{'binding':'EVENT_IMAGES','bucket_name':BUCKET}]:
        raise ValueError('Unexpected R2 resource.')
    ss=cfg.get('services',[])
    if len(ss)!=1 or ss[0].get('binding')!='AUTH' or not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,62}',ss[0].get('service','')) or ss[0]['service']==WORKER:
        raise ValueError('Unexpected Auth Worker binding.')
    want=[{'pattern':ROUTE,'zone_name':ZONE}] if allow_route else []
    if cfg.get('routes',[])!=want:
        raise ValueError('Only the exact isolated preview route is allowed.')

def generate(database_id, auth_worker, routes=None):
    database_id=str(uuid.UUID(database_id))
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,62}',auth_worker) or auth_worker==WORKER:
        raise ValueError('Invalid confirmed Auth Worker name.')
    template=(ROOT/'backend'/'wrangler.preview.example.toml').read_text()
    result=template.replace('REPLACE_WITH_NEW_PREVIEW_D1_UUID',database_id).replace('service = "jmc-auth"',f'service = "{auth_worker}"')
    if routes is not None:
        conflicts=[r for r in routes if intersect_more_specific(r['pattern'])]
        if conflicts:
            raise ValueError('Existing overlapping route(s); stop for manual review: '+', '.join(r['pattern'] for r in conflicts))
        result+='\n[[routes]]\npattern = "'+ROUTE+'"\nzone_name = "'+ZONE+'"\n'
    verify(tomllib.loads(result),routes is not None)
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--database-id',required=True,help='UUID of verified new, empty preview D1')
    p.add_argument('--auth-worker',required=True,help='Confirmed existing Auth Worker name')
    p.add_argument('--routes-export',type=pathlib.Path,help='Full route JSON; enables the narrow route only when no conflict exists')
    p.add_argument('--output',type=pathlib.Path,required=True,help='New config path; refuses to overwrite')
    args=p.parse_args()
    try:
        routes=parse_routes(json.loads(args.routes_export.read_text())) if args.routes_export else None
        output=generate(args.database_id,args.auth_worker,routes)
        with args.output.open('x') as f: f.write(output)
    except (ValueError,KeyError,OSError) as e: p.exit(2,f'BLOCKED: {e}\n')
    print('Created offline config; no Cloudflare calls were made. Verify account, resource ownership and quota before deployment.')
if __name__=='__main__': main()
