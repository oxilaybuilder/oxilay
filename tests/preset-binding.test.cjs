const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
global.window = {};
global.OxilayUI = {};
global.OxilayDesign = {};
const presets = {
	flex: {
		group: 'flex-container',
		styles: {
			desktop: { 'flex-direction': 'row', 'column-gap': '8px' },
			tablet: { 'row-gap': '6px' },
		},
	},
	grid: {
		group: 'grid-container',
		styles: {
			desktop: { 'grid-auto-flow': 'row', 'column-gap': '24px' },
			mobile: { 'column-gap': '2px' },
		},
	},
};
global.oxilayConfig = {
	design: { values: { presets } },
	presetGroups: {
		'flex-container': [ 'flex-direction', 'column-gap', 'row-gap' ],
		'grid-container': [ 'grid-auto-flow', 'column-gap', 'row-gap' ],
	},
};
require( '../assets/js/presets.js' );
for ( const [ from, to ] of [
	[ 'flex', 'grid' ],
	[ 'grid', 'flex' ],
] ) {
	test(
		'Switch from ' + from + ' to ' + to + ' without conflicting gap values',
		() => {
			const node = {
				style: { desktop: { root: { normal: { color: '#aaa' } } } },
			};
			const binding = window.OxilayPresets.binding(
				node,
				'root',
				'normal',
				'desktop',
				( style ) => {
					node.style = style;
				}
			);
			for ( const id of [ from, to ] )
				binding.write( { group: presets[ id ].group, id } );
			assert.equal(
				binding.reference( presets[ from ].group ),
				undefined
			);
			assert.equal( binding.reference( presets[ to ].group ).id, to );
			const mobile = binding.effective( 'mobile' );
			assert.equal( binding.effective( 'desktop' ).color, '#aaa' );
			assert.equal(
				mobile[ 'column-gap' ],
				to === 'grid' ? '2px' : '8px'
			);
			assert.equal(
				mobile[ 'row-gap' ],
				to === 'grid' ? undefined : '6px'
			);
			binding.write( {
				updates: { 'column-gap': '5px' },
				size: 'mobile',
			} );
			assert.equal( binding.reference( presets[ to ].group ), undefined );
			assert.equal(
				binding.effective( 'mobile' )[ 'column-gap' ],
				'5px'
			);
			assert.equal(
				binding.effective( 'desktop' )[ 'column-gap' ],
				presets[ to ].styles.desktop[ 'column-gap' ]
			);
		}
	);
}
