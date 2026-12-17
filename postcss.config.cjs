const autoprefixer = require( 'autoprefixer' );
const cssnano = require( 'cssnano' );

module.exports = {
	plugins: [
		autoprefixer( {
			overrideBrowserslist: [
				'last 2 versions',
				'Safari >= 15.4',
				'iOS >= 15.4',
				'not dead',
			],
			remove: false,
		} ),
		cssnano( {
			preset: [
				'default',
				{
					// Preserve responsive calculations, state order and authored longhands.
					calc: false,
					mergeRules: false,
					mergeLonghand: false,
					normalizeUrl: false,
				},
			],
		} ),
	],
};
