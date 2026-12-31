import unittest, tomllib
from preflight import generate, parse_routes, verify, ROUTE
ID='11111111-1111-4111-8111-111111111111'
class PreflightTests(unittest.TestCase):
    def test_no_route_by_default(self):
        c=tomllib.loads(generate(ID,'jmc-auth'))
        verify(c,False)
        self.assertNotIn('routes',c)
    def test_broader_routes_unmodified(self):
        routes=[{'pattern':'auth.justminecraft.org/*','script':'jmc-auth'},{'pattern':'justminecraft.org/*','script':'other'}]
        c=tomllib.loads(generate(ID,'jmc-auth',routes))
        self.assertEqual(c['routes'][0]['pattern'],ROUTE)
        verify(c,True)
    def test_collision(self):
        for p in [ROUTE,'https://'+ROUTE,ROUTE[:-1]+'state','https://AUTH.JUSTMINECRAFT.ORG/preview/road-to-end-8f42c7/events-api/*','*.justminecraft.org/preview/road-to-end-8f42c7/events-api/state']:
            with self.subTest(p=p):
                with self.assertRaises(ValueError): generate(ID,'jmc-auth',[{'pattern':p}])
    def test_invalid_names_and_id(self):
        for db,auth in [('not-a-uuid','jmc-auth'),(ID,'jmc-events-preview'),(ID,'x"\n[vars]')]:
            with self.assertRaises(ValueError): generate(db,auth)
    def test_pagination_or_failed_export(self):
        for r in [{'success':False,'result':[]},{'success':True,'result':[],'result_info':{'total_pages':2}},{'result':[],'result_info':{'total_count':1}},[{'script':'x'}]]:
            with self.assertRaises(ValueError): parse_routes(r)
    def test_tamper(self):
        c=tomllib.loads(generate(ID,'jmc-auth',[]))
        c['routes'][0]['pattern']='auth.justminecraft.org/*'
        with self.assertRaises(ValueError): verify(c,True)
if __name__=='__main__': unittest.main()
