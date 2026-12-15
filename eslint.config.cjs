module.exports = [
	...require( '@wordpress/eslint-plugin' ).configs.recommended,
	{
		languageOptions: {
			ecmaVersion: 2022,
			globals: {
				...require( 'globals' ).browser,
				Oxilay: 'readonly',
				structuredClone: 'readonly',
			},
		},
	},
];
