import json
import unittest
from pathlib import Path
import numpy as np
from pipeline import depth, integrate

class TestAeroRad(unittest.TestCase):
    def setUp(self):
        self.study=json.loads(Path('results.js').read_text().split('=',1)[1][:-1])
        self.flights=self.study['flights']
        self.a=np.vstack([f['points'] for f in self.flights])

    def test_standard_atmosphere(self):
        self.assertAlmostEqual(depth(0),1033.23,1)
        self.assertAlmostEqual(depth(11000),230.78,1)
        self.assertTrue(np.all(np.diff(depth(np.arange(8000,16001)))<0))

    def test_gap_and_units(self):
        self.assertEqual(integrate(np.array([0,60,600,660]),np.array([0.,12.,6.,6.])),(.2,120))

    def test_population(self):
        self.assertEqual((len(self.flights),len(self.a),sum(self.a[:,2]==0)),(38,5970,813))
        self.assertTrue(np.isfinite(self.a).all())
        np.testing.assert_allclose(depth(self.a[:,1]*1000),self.a[:,3],atol=.0051)

    def test_integrals(self):
        for f in self.flights:
            t,_,r,*_=np.array(f['points']).T
            self.assertTrue(np.all(np.diff(t)>0))
            dose,seconds=integrate(t,r)
            self.assertAlmostEqual(dose,f['dose'])
            self.assertEqual(seconds,f['seconds'])

    def test_predictions(self):
        r,p=self.a[:,2],self.a[:,6]
        err=r-p
        metrics=[np.abs(err).mean(),np.sqrt(np.mean(err**2)),1-err@err/np.sum((r-r.mean())**2)]
        np.testing.assert_allclose(metrics,self.study['metrics'][-1][1:4],atol=1e-6)
